// Nội dung email. Giao diện HTML sẽ được dựng đúng EM01/EM02 trên Figma ở bước giao diện.
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function verifyEmail(name: string, link: string) {
  return {
    subject: 'IELTS4U - Xác thực email của bạn',
    text: `Xin chào ${name},\nHãy xác thực email bằng liên kết sau (hết hạn sau 24 giờ): ${link}`,
    html: `<p>Xin chào ${esc(name)},</p><p><a href="${esc(link)}">Xác thực email</a></p><p>Liên kết hết hạn sau 24 giờ.</p>`,
  };
}
export function resetPassword(name: string, link: string) {
  return {
    subject: 'IELTS4U - Đặt lại mật khẩu',
    text: `Xin chào ${name},\nĐặt lại mật khẩu tại: ${link}\nLink hết hạn sau 30 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.`,
    html: `<p>Xin chào ${esc(name)},</p><p><a href="${esc(link)}">Đặt lại mật khẩu</a></p><p>Link hết hạn sau 30 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>`,
  };
}
export function emailAlreadyUsed() {
  return {
    subject: 'IELTS4U - Có người vừa dùng email của bạn để đăng ký',
    text: 'Có người vừa dùng email này để đăng ký tài khoản IELTS4U. Nếu là bạn, hãy đăng nhập hoặc dùng "Quên mật khẩu". Nếu không, bạn có thể bỏ qua email này.',
    html: '<p>Có người vừa dùng email này để đăng ký tài khoản IELTS4U.</p><p>Nếu là bạn, hãy đăng nhập hoặc dùng "Quên mật khẩu". Nếu không, bạn có thể bỏ qua email này.</p>',
  };
}
export function passwordChanged() {
  return {
    subject: 'IELTS4U - Mật khẩu của bạn đã được thay đổi',
    text: 'Mật khẩu tài khoản IELTS4U của bạn vừa được đặt lại. Mọi thiết bị đã được đăng xuất.',
    html: '<p>Mật khẩu tài khoản IELTS4U của bạn vừa được đặt lại. Mọi thiết bị đã được đăng xuất.</p>',
  };
}
