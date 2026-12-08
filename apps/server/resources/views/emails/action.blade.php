{{--
  EM01 · Email xác thực (108:302) và EM02 · Email đặt lại mật khẩu (130:729): chung một bố cục, chỉ khác chữ.
  Email dùng bảng và style nội dòng (nhiều ứng dụng email bỏ <style> và không hiện SVG), ảnh PNG tải từ WEB_ORIGIN.
  Khung Figma rộng 1440: giữ cỡ chữ và tỉ lệ lề (162/1440 ≈ 11,25%), co lại theo màn hình người đọc.
--}}
<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>{{ $title }}</title>
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:ital,wght@0,300;0,600;0,700;1,300&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:#ffffff;">
@php($font = "'Be Vietnam Pro', Arial, Helvetica, sans-serif")
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:1440px;background:#ffffff;">
  <tr><td style="padding:59px 8.4% 0;">
    <img src="{{ $origin }}/email/badge.png" width="271" height="68" alt="IELTS4U" style="display:block;border:0;width:271px;max-width:100%;height:auto;">
  </td></tr>
  <tr><td align="center" style="padding:12px 0 0;">
    <img src="{{ $origin }}/email/hero.png" width="180" height="180" alt="" style="display:block;border:0;width:180px;height:180px;">
  </td></tr>
  <tr><td align="center" style="padding:29px 16px 0;font-family:{!! $font !!};font-weight:700;font-size:40px;line-height:normal;color:#000000;">{{ $title }}</td></tr>
  <tr><td style="padding:36px 11.25% 0;font-family:{!! $font !!};font-weight:300;font-size:20px;line-height:normal;letter-spacing:2px;color:#000000;">
    <p style="margin:0 0 15px;">Xin chào {{ $name }},</p>
    <p style="margin:0;">{{ $intro }}</p>
  </td></tr>
  <tr><td align="center" style="padding:{{ $buttonGap }}px 16px 0;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:538px;max-width:100%;"><tr>
      <td align="center" style="height:101px;background:#5dfff2;background:rgba(23,255,236,0.7);border:1px solid #9d9d9d;border-radius:24px;box-shadow:4px 4px 8px 0 rgba(0,0,0,0.25);">
        <a href="{{ $link }}" target="_blank" style="display:block;line-height:101px;font-family:{!! $font !!};font-weight:600;font-size:32px;color:#ffffff;text-decoration:none;">{{ $button }}</a>
      </td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:{{ $afterButton }}px 11.25% 0;font-family:{!! $font !!};font-weight:300;font-size:20px;line-height:normal;letter-spacing:1px;color:#000000;">Nếu nút không hoạt động, sao chép liên kết sau vào trình duyệt</td></tr>
  <tr><td style="padding:21px 11.25% 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:1032px;"><tr>
      <td style="padding:29px 35px;border:1px solid #000000;background:#ffffff;font-family:{!! $font !!};font-style:italic;font-weight:300;font-size:20px;line-height:normal;letter-spacing:1px;color:#000000;word-break:break-all;">
        <a href="{{ $link }}" target="_blank" style="color:#000000;text-decoration:none;">{{ $link }}</a>
      </td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:31px 11.25% 0;font-family:{!! $font !!};font-weight:300;font-size:20px;line-height:normal;letter-spacing:1px;color:#000000;">{{ $note }}</td></tr>
  <tr><td style="padding-top:{{ $footerGap }}px;"></td></tr>
  <tr><td align="center" style="height:144px;background:#d9d9d9;font-family:{!! $font !!};font-weight:600;font-size:32px;line-height:normal;color:#000000;padding:0 16px;">IELTS4U · Hỗ trợ: <a href="mailto:{{ $support }}" style="color:#000000;text-decoration:none;">{{ $support }}</a></td></tr>
</table>
</td></tr>
</table>
</body>
</html>
