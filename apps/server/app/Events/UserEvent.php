<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

/**
 * Sự kiện realtime gửi tới kênh riêng của một người dùng (private-user.{id}), tên sự kiện = $type
 * (message.new, message.read, message.deleted, presence.changed, notification.new, …) — docs/02 mục 9.5.
 */
class UserEvent implements ShouldBroadcastNow
{
    public function __construct(public string $userId, public string $type, public array $payload) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('user.'.$this->userId)];
    }

    public function broadcastAs(): string
    {
        return $this->type;
    }

    public function broadcastWith(): array
    {
        return $this->payload;
    }
}
