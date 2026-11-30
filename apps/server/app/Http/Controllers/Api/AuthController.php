<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AuthService;
use App\Services\PasswordService;
use App\Services\SessionService;
use App\Support\ApiError;
use App\Support\Crypto;
use App\Support\Input;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\Cookie;

/** Đăng ký, đăng nhập, refresh, đăng xuất, quên/đặt lại mật khẩu (docs/02 mục 3.1–3.3). */
class AuthController extends Controller
{
    private const RT_PATH = '/api/v1/auth';

    private const EMAIL = ['required', 'string', 'max:254', 'email:rfc'];

    private const EMAIL_MSG = ['email.email' => 'Email không đúng định dạng', 'email.required' => 'Vui lòng nhập email', 'new_email.email' => 'Email không đúng định dạng'];

    public function __construct(private AuthService $auth) {}

    private static function rtCookie(): string
    {
        return app()->environment('production') ? '__Secure-rt' : 'rt';
    }

    private function withSessionCookies($res, string $refreshToken)
    {
        $secure = app()->environment('production');
        $exp = time() + SessionService::ABSOLUTE_TTL_SECONDS;
        $res->headers->setCookie(Cookie::create(self::rtCookie(), $refreshToken, $exp, self::RT_PATH, null, $secure, true, true, Cookie::SAMESITE_STRICT));
        $res->headers->setCookie(Cookie::create('csrf', Crypto::randomToken(), $exp, '/', null, $secure, false, true, Cookie::SAMESITE_STRICT));

        return $res;
    }

    private function clearSessionCookies($res)
    {
        $res->headers->clearCookie(self::rtCookie(), self::RT_PATH);
        $res->headers->clearCookie('csrf', '/');

        return $res;
    }

    /** Double-submit CSRF cho /auth/refresh và /auth/logout (docs/02 mục 11.5). */
    private function checkCsrf(Request $r): void
    {
        $c = (string) $r->cookie('csrf');
        $h = (string) $r->header('X-CSRF-Token');
        if ($c === '' || ! hash_equals($c, $h)) {
            throw new ApiError(403, 'CSRF_FAILED', 'Yêu cầu không hợp lệ');
        }
    }

    public function register(Request $r): JsonResponse
    {
        $d = Input::validate($r->all(), [
            'full_name' => 'required|string|max:100',
            'email' => self::EMAIL,
            'password' => PasswordService::RULE,
            'confirm_password' => 'required|string|same:password',
            'accept_terms' => 'required|accepted',
            'captcha_token' => 'nullable|string|max:4096',
        ], ['full_name.required' => 'Vui lòng nhập họ tên', 'full_name.max' => 'Họ tên tối đa 100 ký tự', 'accept_terms.*' => 'Bạn cần đồng ý với điều khoản', 'confirm_password.same' => 'Mật khẩu xác nhận không khớp']
            + self::EMAIL_MSG + array_combine(array_map(fn ($k) => "password.$k", array_keys(PasswordService::MESSAGES)), PasswordService::MESSAGES));
        if ($r->input('accept_terms') !== true) {
            throw ApiError::validation(['accept_terms' => 'Bạn cần đồng ý với điều khoản']);
        }

        return response()->json($this->auth->register($d, $this->ip($r)), 202);
    }

    public function changeEmail(Request $r): JsonResponse
    {
        $d = Input::validate($r->all(), ['registration_ticket' => 'required|string|min:10|max:200', 'new_email' => self::EMAIL], self::EMAIL_MSG);

        return response()->json($this->auth->changeEmail($d['registration_ticket'], $d['new_email'], $this->ip($r)), 202);
    }

    public function resend(Request $r): JsonResponse
    {
        $d = Input::validate($r->all(), ['registration_ticket' => 'required_without:email|string|min:10|max:200', 'email' => 'required_without:registration_ticket|string|max:254|email:rfc'], self::EMAIL_MSG);

        return response()->json($this->auth->resendVerify($d, $this->ip($r)), 202);
    }

    public function verify(Request $r): JsonResponse
    {
        $d = Input::validate($r->all(), ['token' => 'required|string|min:10|max:200']);

        return response()->json($this->auth->verifyEmail($d['token']));
    }

    public function login(Request $r): JsonResponse
    {
        $d = Input::validate($r->all(), [
            'email' => self::EMAIL,
            'password' => 'required|string|max:128',
            'captcha_token' => 'nullable|string|max:4096',
            'device' => 'required|array',
            'device.fingerprint' => 'required|string|min:8|max:128',
            'device.name' => 'required|string|min:1|max:100',
        ], ['password.required' => 'Vui lòng nhập mật khẩu'] + self::EMAIL_MSG);
        [$refresh, $body] = $this->auth->login($d, $this->ip($r));

        return $this->withSessionCookies(response()->json($body), $refresh);
    }

    public function refresh(Request $r): JsonResponse
    {
        $this->checkCsrf($r);
        $token = $r->cookie(self::rtCookie());
        if (! $token) {
            throw ApiError::sessionRevoked();
        }
        try {
            [$access, $refresh] = $this->auth->refresh((string) $token, $this->ip($r));
        } catch (ApiError $e) {
            // Gắn lệnh xóa cookie vào phản hồi lỗi.
            $res = response()->json(['error' => ['code' => $e->errorCode, 'message' => $e->getMessage(), 'request_id' => $r->attributes->get('request_id')]], $e->status);

            return $this->clearSessionCookies($res);
        }

        return $this->withSessionCookies(response()->json(['access_token' => $access, 'expires_in' => 900]), $refresh);
    }

    public function logout(Request $r): Response
    {
        $this->checkCsrf($r);
        $this->auth->logout($this->user($r)['sid']);

        return $this->clearSessionCookies(response()->noContent());
    }

    public function forgot(Request $r): JsonResponse
    {
        $d = Input::validate($r->all(), ['email' => self::EMAIL, 'captcha_token' => 'nullable|string|max:4096'], self::EMAIL_MSG);

        return response()->json($this->auth->forgot($d['email'], $this->ip($r)), 202);
    }

    public function validateReset(Request $r): JsonResponse
    {
        $d = Input::validate(['token' => $r->query('token')], ['token' => 'required|string|min:10|max:200']);

        return response()->json($this->auth->validateReset($d['token']));
    }

    public function reset(Request $r): JsonResponse
    {
        $d = Input::validate($r->all(), [
            'token' => 'required|string|min:10|max:200',
            'new_password' => PasswordService::RULE,
            'confirm_password' => 'required|string|same:new_password',
        ], ['confirm_password.same' => 'Mật khẩu xác nhận không khớp'] + array_combine(array_map(fn ($k) => "new_password.$k", array_keys(PasswordService::MESSAGES)), PasswordService::MESSAGES));

        return response()->json($this->auth->reset($d['token'], $d['new_password']));
    }
}
