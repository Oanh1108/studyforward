import type { Metadata } from 'next';
import { Ban, Database, Share2 } from 'lucide-react';
import LegalDoc, { type LegalHighlight, type LegalSection } from '@/components/landing/LegalDoc';
import { COOKIE_AUTH } from '@/lib/authToken';

export const metadata: Metadata = {
  title: 'Chính sách bảo mật',
  description: 'StudyForward thu thập dữ liệu nào, dùng vào việc gì và chia sẻ với những dịch vụ bên thứ ba nào.',
  alternates: { canonical: '/privacy' },
};

// Everything below describes how the service works today (read from the code). It makes no promise beyond that.
const SECTIONS: LegalSection[] = [
  {
    title: 'Dữ liệu chúng tôi lưu',
    paragraphs: ['Khi bạn tạo tài khoản và học trên StudyForward, dịch vụ lưu các nhóm dữ liệu sau trên máy chủ:'],
    bullets: [
      'Tài khoản: tên, email, mật khẩu (được băm bằng bcrypt, không lưu dạng chữ thường) hoặc mã định danh Google nếu bạn đăng nhập bằng Google, ảnh đại diện và ảnh bìa nếu bạn tải lên.',
      'Dữ liệu học tập: sổ từ vựng và thư mục, ghi chú, việc cần làm, bảng học tập, kết quả và tiến độ nghe chép, lịch sử ôn tập, lộ trình, mục tiêu và giờ nhắc học.',
      'Thống kê hoạt động: số phút học mỗi ngày, chuỗi ngày học, điểm XP, tổng thời gian học.',
      'Nhật ký thao tác của quản trị viên, chỉ liên quan đến việc quản lý hệ thống.',
      'Trạng thái truy cập: khi bạn mở ứng dụng, dịch vụ ghi lại lần cuối bạn có mặt, thời điểm bắt đầu lượt truy cập hiện tại và việc bạn đang ở màn hình học hay không. Quản trị viên xem được tên, email và các mốc này của người dùng trong 7 ngày gần nhất để theo dõi hệ thống.',
      'Bảng đua top: tên hiển thị, ảnh đại diện, điểm XP, số phút học và chuỗi ngày học của bạn được người học khác đã đăng nhập nhìn thấy. Email không bao giờ hiện. Bạn có thể ẩn mình bất cứ lúc nào ngay trên trang Đua top.',
    ],
  },
  {
    title: 'Dữ liệu lưu trên trình duyệt của bạn',
    bullets: [
      COOKIE_AUTH
        ? 'Một cookie đăng nhập (accessToken) do máy chủ đặt ở chế độ httpOnly: mã đăng nhập nằm trong cookie này và mã chạy trong trang web không đọc được. Trình duyệt chỉ lưu thông tin hồ sơ cơ bản trong localStorage hoặc sessionStorage để biết bạn đã đăng nhập.'
        : 'Một cookie đăng nhập (accessToken) do máy chủ đặt ở chế độ httpOnly, cùng mã đăng nhập và thông tin hồ sơ cơ bản trong localStorage hoặc sessionStorage để giữ phiên đăng nhập.',
      'Tùy chọn giao diện (sáng hoặc tối), ngôn ngữ học và một phần tiến độ nghe chép để danh sách đề hiển thị đúng khi bạn quay lại.',
      'Mô hình nhận diện giọng nói chạy trên thiết bị được trình duyệt lưu đệm sau lần tải đầu tiên.',
    ],
  },
  {
    title: 'Dịch vụ bên thứ ba nhận dữ liệu của bạn',
    paragraphs: ['Một số tính năng gửi dữ liệu tới bên thứ ba để hoạt động. Chỉ những tính năng bạn dùng mới gửi dữ liệu:'],
    bullets: [
      'Google Gemini (trí tuệ nhân tạo): văn bản bạn nhập khi dùng AI điền nghĩa từ vựng, hội thoại với AI, luyện nói, chấm tóm tắt và tạo file nghe từ các từ trong ghi chú được gửi tới Google để tạo phản hồi. Đừng nhập thông tin nhạy cảm vào các ô này.',
      'Đăng nhập bằng Google: nếu bạn chọn cách này, Google cung cấp cho dịch vụ tên, email và mã định danh tài khoản.',
      'Nhận diện giọng nói: màn hình hội thoại dùng chức năng nhận diện giọng nói có sẵn của trình duyệt; trên một số trình duyệt, âm thanh được gửi tới nhà cung cấp trình duyệt để xử lý. Chức năng luyện phát âm khác chuyển giọng nói thành chữ ngay trên thiết bị, âm thanh không rời khỏi máy; mô hình được tải về từ Hugging Face.',
      'Phụ đề YouTube: khi bạn dán liên kết YouTube để học theo video, liên kết được gửi tới dịch vụ lấy phụ đề Supadata.',
      'Email: thư đặt lại mật khẩu được gửi qua máy chủ email của dịch vụ.',
      'Nhà cung cấp hạ tầng đám mây lưu trữ trang web, máy chủ và cơ sở dữ liệu.',
    ],
  },
  {
    title: 'Điều dịch vụ hiện không làm',
    bullets: [
      'Không hiển thị quảng cáo và không tích hợp công cụ theo dõi quảng cáo.',
      'Trang chủ không đặt cookie theo dõi. Phông chữ được lưu trên chính máy chủ của dịch vụ, không gọi tới máy chủ phông của Google khi bạn truy cập.',
      'Giọng đọc trong phần thử nghe chép do trình duyệt của bạn tạo ra, không gửi câu nào đi.',
    ],
  },
  {
    title: 'Mục đích sử dụng dữ liệu',
    paragraphs: ['Dữ liệu được dùng để cung cấp các tính năng bạn chọn: đăng nhập, lưu và đồng bộ việc học, tính lịch ôn tập, hiển thị thống kê, nhắc học và khôi phục tài khoản.'],
  },
  {
    title: 'Quyền của bạn',
    bullets: [
      'Bạn có thể xem và sửa thông tin hồ sơ, từ vựng, ghi chú và mục tiêu ngay trong ứng dụng.',
      'Hiện ứng dụng chưa có nút xóa tài khoản. Để xóa tài khoản và dữ liệu đi kèm, hoặc để hỏi dữ liệu nào đang được lưu về bạn, hãy gửi yêu cầu qua thông tin liên hệ bên dưới.',
    ],
  },
  {
    title: 'Thay đổi chính sách',
    paragraphs: ['Khi cách dịch vụ xử lý dữ liệu thay đổi, chúng tôi cập nhật trang này và ghi lại ngày sửa đổi ở đầu trang.'],
  },
];

const HIGHLIGHTS: LegalHighlight[] = [
  { icon: Database, title: 'Lưu để bạn học tiếp', text: 'Tài khoản, từ vựng, tiến độ. Mật khẩu được băm, không lưu dạng chữ thường.' },
  { icon: Share2, title: 'Chỉ gửi khi bạn dùng', text: 'Tính năng AI, YouTube, đăng nhập Google mới gửi dữ liệu tới bên thứ ba.' },
  { icon: Ban, title: 'Không quảng cáo', text: 'Không công cụ theo dõi quảng cáo, trang chủ không đặt cookie theo dõi.' },
];

export default function PrivacyPage() {
  return (
    <LegalDoc
      title="Chính sách bảo mật"
      intro="Trang này mô tả StudyForward lưu dữ liệu gì về bạn, dùng vào việc gì và gửi tới những dịch vụ bên thứ ba nào. Nội dung phản ánh cách dịch vụ đang hoạt động."
      sections={SECTIONS}
      highlights={HIGHLIGHTS}
      current="privacy"
    />
  );
}
