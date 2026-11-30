<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;

/** Sinh khóa bí mật cho .env: cặp khóa Ed25519 ký JWT, pepper mật khẩu, khóa ký URL tệp. */
class GenerateKeys extends Command
{
    protected $signature = 'ielts:keys';

    protected $description = 'In ra các khóa bí mật mới để dán vào .env';

    public function handle(): int
    {
        $kp = sodium_crypto_sign_keypair();
        $this->line('JWT_PRIVATE_KEY_B64='.base64_encode(sodium_crypto_sign_secretkey($kp)));
        $this->line('JWT_PUBLIC_KEY_B64='.base64_encode(sodium_crypto_sign_publickey($kp)));
        $this->line('PASSWORD_PEPPER='.bin2hex(random_bytes(32)));
        $this->line('FILE_URL_SECRET='.bin2hex(random_bytes(32)));

        return self::SUCCESS;
    }
}
