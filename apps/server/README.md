# IELTS4U — backend (PHP · Laravel 12 · MVC)

| Tầng | Thư mục |
|---|---|
| Presentation (Controller) | `app/Http/Controllers/Api`, `app/Http/Middleware` |
| Business (Service) | `app/Services` (`Exams/`, `Ai/`) |
| Data Access (Model) | `app/Models` (Eloquent), `database/migrations` |
| Job hàng đợi / việc định kỳ | `app/Jobs`, `routes/console.php` |

## Chạy
```bash
composer install
cp .env.example .env && php artisan key:generate
php artisan ielts:keys          # dán kết quả vào .env
php artisan migrate
php artisan ielts:seed-dev-exam # đề mẫu kỹ thuật (chỉ dev)
php artisan ielts:seed-demo     # dữ liệu mẫu xuyên suốt module (chỉ dev, chạy lại được)
php artisan serve               # http://localhost:8000
php artisan queue:work --queue=ai,default   # job AI
php artisan schedule:work       # tự nộp khi hết giờ, dọn tệp
```
Kiểm thử: `php artisan test` (CSDL `ielts4u_test`, xem `phpunit.xml`).
