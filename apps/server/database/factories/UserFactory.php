<?php

namespace Database\Factories;

use App\Models\User;
use App\Services\PasswordService;
use App\Support\Crypto;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * Password hash dùng chung cho factory (tránh băm Argon2 nhiều lần).
     */
    protected static ?string $passwordHash;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'id' => (string) Str::ulid(),
            'user_code' => Crypto::randomUserCode(),
            'email' => fake()->unique()->safeEmail(),
            'password_hash' => static::$passwordHash ??= app(PasswordService::class)->hash('password'),
            'full_name' => fake()->name(),
            'display_name' => fake()->firstName(),
            'role' => 'USER',
            'status' => 'ACTIVE',
            'email_verified_at' => now(),
            'signup_ip' => '127.0.0.1',
            'last_active_at' => now(),
        ];
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }
}
