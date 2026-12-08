<?php

namespace App\Services;

use App\Models\EmailToken;
use App\Models\IpBlock;
use App\Models\LearningGoal;
use App\Models\LoginHistory;
use App\Models\RefreshToken;
use App\Models\Session;
use App\Models\User;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Ip;
use App\Support\Time;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** Đăng ký, xác thực email, đăng nhập, refresh, quên/đặt lại mật khẩu (docs/02 mục 3.1–3.3, 11). */
class AuthService
{
    private const VERIFY_TTL = 24 * 3600;

    private const RESET_TTL = 30 * 60;

    private const TICKET_TTL = 3600;

    private const RESEND_GAP = 60;

    private const IP_CAPTCHA_FAILS = 20;

    public function __construct(
        private RateLimitService $rl,
        private SettingsService $settings,
        private MailService $mail,
        private CaptchaService $captcha,
        private SecurityEventsService $events,
        private IpBlockService $ipBlocks,
        private PasswordService $passwords,
        private SessionService $sessions,
        private TokenService $tokens,
    ) {}

    // ───────────── Đăng ký (docs/02 mục 3.1, 11.3) ─────────────

    public function register(array $in, string $ip): array
    {
        $bucket = Ip::bucket($ip);
        $this->rl->consume("reg:ip:$bucket", 5, 3600);
        $sec = $this->settings->security()['signup_per_ip'];

        // Đếm tài khoản tạo từ IP trong cửa sổ trượt.
        $zkey = "su:$bucket";
        $now = microtime(true);
        $recentList = array_filter(Cache::get($zkey, []), fn ($ts) => $ts > $now - $sec['window_minutes'] * 60);
        $recent = count($recentList);
        if ($recent >= $sec['captcha_after'] && ! $this->captcha->verify($in['captcha_token'] ?? null, $ip)) {
            throw new ApiError(428, 'CAPTCHA_REQUIRED', 'Vui lòng xác minh bạn không phải robot');
        }
        if ($this->passwords->isPwned($in['password'])) {
            throw ApiError::validation(['password' => 'Mật khẩu này đã từng bị lộ. Vui lòng chọn mật khẩu khác']);
        }

        $email = mb_strtolower($in['email']);
        $ticket = Crypto::randomToken();
        if (User::query()->where('email', $email)->exists()) {
            // Không tiết lộ email đã tồn tại: cùng response, báo cho chủ email.
            $this->mail->send($email, ...MailService::emailAlreadyUsed());
            Cache::put('ticket:'.Crypto::sha256($ticket), 'none', self::TICKET_TTL);

            return ['registration_ticket' => $ticket, 'masked_email' => Ip::maskEmail($email)];
        }

        $user = $this->createUser($email, $in['full_name'], $this->passwords->hash($in['password']), $ip);
        $recentList[$user->id] = $now;
        Cache::put($zkey, $recentList, $sec['window_minutes'] * 60);

        if ($recent + 1 >= $sec['block_after']) {
            IpBlock::create(['id' => Crypto::newId(), 'cidr' => $bucket, 'reason' => 'Tạo quá nhiều tài khoản từ 1 IP', 'expires_at' => Time::now()->addDay(), 'created_at' => Time::now()]);
            $this->ipBlocks->invalidate();
            $ids = array_keys($recentList);
            $span = max(1, (int) round(($now - min($recentList)) / 60));
            User::query()->whereIn('id', $ids)->update(['flagged_signup_ip' => true]);
            $this->events->record('SIGNUP_IP_THRESHOLD', null, $ip, ['accounts' => count($ids), 'window_minutes' => $sec['window_minutes'], 'span_minutes' => $span, 'auto_blocked' => true]);
        }

        Cache::put('ticket:'.Crypto::sha256($ticket), $user->id, self::TICKET_TTL);
        $this->sendVerifyEmail($user);

        return ['registration_ticket' => $ticket, 'masked_email' => Ip::maskEmail($email)];
    }

    private function createUser(string $email, string $fullName, string $hash, string $ip): User
    {
        for ($i = 0; $i < 5; $i++) {
            try {
                $now = Time::now();

                return User::create(['id' => Crypto::newId(), 'user_code' => Crypto::randomUserCode(), 'email' => $email, 'full_name' => $fullName, 'password_hash' => $hash, 'signup_ip' => $ip, 'created_at' => $now, 'updated_at' => $now]);
            } catch (UniqueConstraintViolationException $e) {
                // Trùng user_code (hiếm) → thử mã khác. Trùng email do đăng ký đồng thời → báo thử lại.
                if (str_contains($e->getMessage(), 'email')) {
                    throw new ApiError(409, 'CONFLICT', 'Vui lòng thử lại');
                }
            }
        }
        throw new \RuntimeException('Không tạo được user_code');
    }

    private function ticketUser(string $ticket): ?User
    {
        $id = Cache::get('ticket:'.Crypto::sha256($ticket));

        return ! $id || $id === 'none' ? null : User::find($id);
    }

    private function sendVerifyEmail(User $user): void
    {
        $token = Crypto::randomToken();
        DB::transaction(function () use ($user, $token) {
            EmailToken::query()->where('user_id', $user->id)->where('type', 'VERIFY_EMAIL')->whereNull('used_at')->update(['used_at' => Time::db()]);
            EmailToken::create(['id' => Crypto::newId(), 'user_id' => $user->id, 'type' => 'VERIFY_EMAIL', 'token_hash' => Crypto::sha256($token), 'expires_at' => Time::now()->addSeconds(self::VERIFY_TTL), 'created_at' => Time::now()]);
        });
        $this->rl->setFlag("resend:$user->id", self::RESEND_GAP);
        $this->mail->send($user->email, ...MailService::verifyEmail($user->full_name, config('ielts.web_origin')."/xac-thuc-email?token=$token"));
    }

    public function changeEmail(string $ticket, string $newEmail, string $ip): array
    {
        $this->rl->consume('chg:ip:'.Ip::bucket($ip), 10, 3600);
        $user = $this->ticketUser($ticket);
        $email = mb_strtolower($newEmail);
        if (! $user || $user->status !== 'PENDING_VERIFICATION') {
            return ['masked_email' => Ip::maskEmail($email)];
        }
        if (User::query()->where('email', $email)->exists()) {
            $this->mail->send($email, ...MailService::emailAlreadyUsed());

            return ['masked_email' => Ip::maskEmail($email)];
        }
        $user->update(['email' => $email, 'updated_at' => Time::now()]);
        $this->sendVerifyEmail($user);

        return ['masked_email' => Ip::maskEmail($email)];
    }

    public function resendVerify(array $in, string $ip): array
    {
        $this->rl->consume('resend:ip:'.Ip::bucket($ip), 10, 3600);
        $user = null;
        if (! empty($in['registration_ticket'])) {
            $user = $this->ticketUser($in['registration_ticket']);
        } elseif (! empty($in['email'])) {
            $email = mb_strtolower($in['email']);
            $this->rl->consume('resend:em:'.Crypto::sha256($email), 3, 3600);
            $user = User::query()->where('email', $email)->first();
        }
        if ($user && $user->status === 'PENDING_VERIFICATION') {
            $ttl = $this->rl->flagTtl("resend:$user->id");
            if ($ttl > 0) {
                return ['retry_after_seconds' => $ttl];
            }
            $this->rl->consume('resend:em:'.Crypto::sha256($user->email).':sent', 3, 3600);
            $this->sendVerifyEmail($user);
        }

        return ['retry_after_seconds' => self::RESEND_GAP];
    }

    public function verifyEmail(string $token): array
    {
        $row = EmailToken::query()->where('token_hash', Crypto::sha256($token))->first();
        if (! $row || $row->type !== 'VERIFY_EMAIL' || $row->used_at || $row->expires_at->isPast()) {
            throw new ApiError(410, 'TOKEN_INVALID_OR_EXPIRED', 'Liên kết đã hết hạn hoặc không hợp lệ');
        }
        DB::transaction(function () use ($row) {
            EmailToken::query()->where('id', $row->id)->update(['used_at' => Time::db()]);
            User::query()->where('id', $row->user_id)->where('status', 'PENDING_VERIFICATION')->update(['status' => 'ACTIVE', 'email_verified_at' => Time::db()]);
        });

        return ['verified' => true];
    }

    // ───────────── Đăng nhập (docs/02 mục 3.2, 11.2) ─────────────

    /** @return array{0:string,1:array} [refreshToken, body] */
    public function login(array $in, string $ip): array
    {
        $bucket = Ip::bucket($ip);
        $this->rl->consume("login:ip:$bucket", 10, 60);
        $sec = $this->settings->security();
        $email = mb_strtolower($in['email']);
        $eh = Crypto::sha256($email);
        $lockKey = "lock:$eh:$bucket";

        $lockTtl = $this->rl->flagTtl($lockKey);
        if ($lockTtl > 0) {
            throw $this->lockedError($lockTtl);
        }
        if ($this->rl->peek("ipfail:$bucket") > self::IP_CAPTCHA_FAILS && ! $this->captcha->verify($in['captcha_token'] ?? null, $ip)) {
            throw new ApiError(428, 'CAPTCHA_REQUIRED', 'Vui lòng xác minh bạn không phải robot');
        }

        $user = User::query()->where('email', $email)->first();
        $ok = $this->passwords->verify($user?->password_hash, $in['password']);

        if (! $user || ! $ok) {
            $this->rl->hit("ipfail:$bucket", 3600);
            [$count] = $this->rl->hit("lf:$eh:$bucket", $sec['login_lock_minutes'] * 60);
            if ($user) {
                LoginHistory::create(['id' => Crypto::newId(), 'user_id' => $user->id, 'device_name' => $in['device']['name'], 'ip' => $ip, 'success' => false, 'created_at' => Time::now()]);
                // Nhật ký hoạt động: đăng nhập tài khoản quản trị thất bại.
                if (in_array($user->role, ['MODERATOR', 'ADMIN'], true)) {
                    $this->events->audit('ADMIN_LOGIN', $user->id, 'session', null, ['target_label' => $in['device']['name'].' · sai mật khẩu'], $ip, 'FAILURE', $user->role);
                }
            }
            if ($count >= $sec['login_max_failures']) {
                $this->rl->setFlag($lockKey, $sec['login_lock_minutes'] * 60);
                $this->rl->clear("lf:$eh:$bucket");
                $this->events->record('LOGIN_LOCKED', $user?->id, $ip, ['failures' => $count, 'minutes' => $sec['login_lock_minutes'], 'email' => $email]);
                throw $this->lockedError($sec['login_lock_minutes'] * 60);
            }
            throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không chính xác');
        }

        // Chỉ khi mật khẩu đúng mới báo trạng thái tài khoản (chống dò email).
        if ($user->status === 'PENDING_VERIFICATION') {
            throw new ApiError(403, 'EMAIL_NOT_VERIFIED', 'Email chưa được xác thực');
        }
        if ($user->status === 'LOCKED') {
            if (! $user->locked_until || $user->locked_until->isFuture()) {
                $retry = $user->locked_until ? (int) ceil($user->locked_until->getTimestamp() - microtime(true)) : null;
                throw new ApiError(423, 'ACCOUNT_LOCKED', 'Tài khoản đã bị khóa', $retry ? ['retry_after_seconds' => $retry] : null);
            }
            $user->update(['status' => 'ACTIVE', 'locked_until' => null, 'lock_reason' => null]);
        }

        $this->rl->clear("lf:$eh:$bucket");
        [$session, $refreshToken, $replaced] = $this->sessions->create($user->id, $in['device'], $ip);
        LoginHistory::create(['id' => Crypto::newId(), 'user_id' => $user->id, 'session_id' => $session->id, 'device_name' => $in['device']['name'], 'ip' => $ip, 'success' => true, 'created_at' => Time::now()]);
        $user->update(['last_active_at' => Time::now()]);
        if (in_array($user->role, ['MODERATOR', 'ADMIN'], true)) {
            $this->events->audit('ADMIN_LOGIN', $user->id, 'session', $session->id, ['target_label' => $in['device']['name']], $ip, 'SUCCESS', $user->role);
        }

        $access = $this->tokens->sign(['sub' => $user->id, 'sid' => $session->id, 'role' => $user->role, 'ver' => $user->token_version]);

        return [$refreshToken, [
            'access_token' => $access,
            'expires_in' => TokenService::ACCESS_TTL_SECONDS,
            'user' => ['id' => $user->id, 'full_name' => $user->full_name, 'role' => $user->role, 'avatar_url' => app(\App\Services\Social\SocialService::class)->avatarUrl($user->avatar_key), 'onboarding_goal_set' => LearningGoal::query()->where('user_id', $user->id)->exists()],
            'replaced_session' => $replaced ? ['device' => $replaced->device_name, 'last_active_at' => Time::iso($replaced->last_active_at)] : null,
        ]];
    }

    private function lockedError(int $seconds): ApiError
    {
        return new ApiError(423, 'ACCOUNT_LOCKED', 'Bạn đã nhập sai quá 5 lần. Vui lòng thử lại sau!', ['retry_after_seconds' => $seconds], ['Retry-After' => (string) $seconds]);
    }

    /** Xoay vòng refresh token. Token đã dùng bị dùng lại → thu hồi mọi phiên (dấu hiệu bị đánh cắp). @return array{0:string,1:string} [access, refresh] */
    public function refresh(string $token, string $ip): array
    {
        $row = RefreshToken::query()->where('token_hash', Crypto::sha256($token))->first();
        if (! $row) {
            throw ApiError::sessionRevoked();
        }
        $s = Session::find($row->session_id);
        $user = User::find($s->user_id);
        if ($row->used_at) {
            // SCR39: "Dùng lại refresh token — đã thu hồi toàn bộ phiên".
            $this->sessions->revokeAllForUser($s->user_id, 'TOKEN_REUSE');
            $this->events->record('REFRESH_REUSE', $s->user_id, $ip, ['session' => $s->id, 'device' => $s->device_name]);
            throw ApiError::sessionRevoked();
        }
        $now = time();
        if ($s->revoked_at || $row->expires_at->getTimestamp() < $now || $s->absolute_expires_at->getTimestamp() < $now || $s->last_active_at->getTimestamp() + $this->settings->idleSeconds() < $now || $user->status === 'LOCKED') {
            throw ApiError::sessionRevoked();
        }
        // Đánh dấu đã dùng một cách nguyên tử để hai request song song không cùng xoay được.
        if (! RefreshToken::query()->where('id', $row->id)->whereNull('used_at')->update(['used_at' => Time::db()])) {
            throw ApiError::sessionRevoked();
        }
        Session::query()->where('id', $s->id)->update(['last_active_at' => Time::db()]);
        $refresh = $this->sessions->issueRefresh($s->id);
        $access = $this->tokens->sign(['sub' => $s->user_id, 'sid' => $s->id, 'role' => $user->role, 'ver' => $user->token_version]);

        return [$access, $refresh];
    }

    public function logout(string $sid): void
    {
        $this->sessions->revoke([$sid], 'LOGOUT');
    }

    // ───────────── Quên / đặt lại mật khẩu (docs/02 mục 3.3) ─────────────

    public function forgot(string $emailRaw, string $ip): array
    {
        $email = mb_strtolower($emailRaw);
        $this->rl->consume('forgot:ip:'.Ip::bucket($ip), 10, 3600);
        $this->rl->consume('forgot:em:'.Crypto::sha256($email), 3, 3600);
        $user = User::query()->where('email', $email)->first();
        if ($user && $user->status !== 'PENDING_VERIFICATION') {
            $token = Crypto::randomToken();
            DB::transaction(function () use ($user, $token) {
                EmailToken::query()->where('user_id', $user->id)->where('type', 'RESET_PASSWORD')->whereNull('used_at')->update(['used_at' => Time::db()]);
                EmailToken::create(['id' => Crypto::newId(), 'user_id' => $user->id, 'type' => 'RESET_PASSWORD', 'token_hash' => Crypto::sha256($token), 'expires_at' => Time::now()->addSeconds(self::RESET_TTL), 'created_at' => Time::now()]);
            });
            $this->mail->send($user->email, ...MailService::resetPassword($user->full_name, config('ielts.web_origin')."/dat-lai-mat-khau?token=$token"));
        }

        return ['accepted' => true];
    }

    private function resetRow(string $token): EmailToken
    {
        $row = EmailToken::query()->where('token_hash', Crypto::sha256($token))->first();
        if (! $row || $row->type !== 'RESET_PASSWORD' || $row->used_at || $row->expires_at->isPast()) {
            throw new ApiError(410, 'TOKEN_INVALID_OR_EXPIRED', 'Liên kết đã hết hạn hoặc đã được sử dụng');
        }

        return $row;
    }

    public function validateReset(string $token): array
    {
        $this->resetRow($token);

        return ['valid' => true];
    }

    public function reset(string $token, string $newPassword): array
    {
        $row = $this->resetRow($token);
        if ($this->passwords->isPwned($newPassword)) {
            throw ApiError::validation(['new_password' => 'Mật khẩu này đã từng bị lộ. Vui lòng chọn mật khẩu khác']);
        }
        $hash = $this->passwords->hash($newPassword);
        if (! EmailToken::query()->where('id', $row->id)->whereNull('used_at')->update(['used_at' => Time::db()])) {
            throw new ApiError(410, 'TOKEN_INVALID_OR_EXPIRED', 'Liên kết đã hết hạn hoặc đã được sử dụng');
        }
        User::query()->where('id', $row->user_id)->update(['password_hash' => $hash, 'token_version' => DB::raw('token_version + 1'), 'updated_at' => Time::db()]);
        $user = User::find($row->user_id);
        $this->sessions->revokeAllForUser($user->id, 'PASSWORD_CHANGED');
        $this->mail->send($user->email, ...MailService::passwordChanged());

        return ['reset' => true];
    }
}
