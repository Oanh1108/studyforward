import type { Metadata } from 'next';
import { Gift, ShieldAlert, Sparkles } from 'lucide-react';
import LegalDoc, { type LegalHighlight, type LegalSection } from '@/components/landing/LegalDoc';

export const metadata: Metadata = {
  title: 'Điều khoản sử dụng',
  description: 'Các điều khoản khi bạn tạo tài khoản và sử dụng StudyForward.',
  alternates: { canonical: '/terms' },
};

const SECTIONS: LegalSection[] = [
  {
    title: 'Chấp nhận điều khoản',
    paragraphs: ['Khi tạo tài khoản hoặc sử dụng StudyForward, bạn đồng ý với các điều khoản này và với Chính sách bảo mật. Nếu bạn không đồng ý, vui lòng không sử dụng dịch vụ.'],
  },
  {
    title: 'Tài khoản của bạn',
    bullets: [
      'Bạn cung cấp thông tin chính xác và giữ bí mật mật khẩu. Hoạt động xảy ra dưới tài khoản của bạn là trách nhiệm của bạn.',
      'Hãy báo cho chúng tôi nếu bạn nghi ngờ tài khoản bị truy cập trái phép.',
    ],
  },
  {
    title: 'Cách sử dụng hợp lý',
    bullets: [
      'Không cố truy cập trái phép vào hệ thống hoặc dữ liệu của người khác, không gây quá tải dịch vụ.',
      'Không dùng dịch vụ để tự động thu thập hàng loạt nội dung hoặc đăng nội dung vi phạm pháp luật.',
      'Chúng tôi có thể khóa tài khoản vi phạm các điều khoản này.',
    ],
  },
  {
    title: 'Nội dung của bạn',
    paragraphs: ['Từ vựng, ghi chú và các dữ liệu học tập bạn tạo thuộc về bạn. Bạn cho phép dịch vụ lưu, xử lý và hiển thị chúng cho riêng bạn để vận hành các tính năng, kể cả gửi tới các dịch vụ bên thứ ba được nêu trong Chính sách bảo mật khi bạn dùng tính năng tương ứng.'],
  },
  {
    title: 'Nội dung đề luyện và nhãn hiệu',
    bullets: [
      'Các đề và bản ghi âm luyện nghe chỉ dành cho việc học cá nhân. Bạn không sao chép hoặc phân phối lại chúng.',
      'TOEIC là nhãn hiệu của ETS. StudyForward là dịch vụ độc lập và không liên kết với hay được ETS chứng nhận.',
    ],
  },
  {
    title: 'Tính năng AI',
    paragraphs: ['Các gợi ý nghĩa từ, sửa câu và phản hồi hội thoại do trí tuệ nhân tạo tạo ra có thể chưa chính xác. Hãy kiểm tra lại trước khi dựa vào chúng, đặc biệt khi chuẩn bị cho một kỳ thi.'],
  },
  {
    title: 'Phí và thay đổi dịch vụ',
    paragraphs: ['Hiện tại các tính năng cốt lõi của StudyForward được cung cấp miễn phí. Chúng tôi có thể thay đổi, tạm ngừng hoặc ngừng một tính năng, và sẽ thông báo trên trang này khi có thay đổi đáng kể.'],
  },
  {
    title: 'Không bảo đảm kết quả',
    paragraphs: ['StudyForward là công cụ hỗ trợ tự học. Chúng tôi không bảo đảm dịch vụ luôn hoạt động liên tục, không có lỗi, hoặc bảo đảm điểm số bạn đạt được trong bất kỳ kỳ thi nào.'],
  },
  {
    title: 'Thay đổi điều khoản',
    paragraphs: ['Chúng tôi có thể cập nhật các điều khoản này. Ngày sửa đổi gần nhất được ghi ở đầu trang. Việc tiếp tục sử dụng dịch vụ sau khi cập nhật nghĩa là bạn chấp nhận bản mới.'],
  },
];

const HIGHLIGHTS: LegalHighlight[] = [
  { icon: Gift, title: 'Miễn phí hiện tại', text: 'Tính năng cốt lõi miễn phí; thay đổi đáng kể sẽ được thông báo tại đây.' },
  { icon: Sparkles, title: 'AI có thể sai', text: 'Gợi ý và sửa câu của AI cần được bạn kiểm tra lại trước khi dựa vào.' },
  { icon: ShieldAlert, title: 'Học cá nhân', text: 'Đề luyện chỉ để tự học. TOEIC là nhãn hiệu của ETS, chúng tôi không liên kết với ETS.' },
];

export default function TermsPage() {
  return (
    <LegalDoc
      title="Điều khoản sử dụng"
      intro="Đây là những điều bạn đồng ý khi dùng StudyForward. Chúng tôi viết ngắn gọn để bạn đọc hết được."
      sections={SECTIONS}
      highlights={HIGHLIGHTS}
      current="terms"
    />
  );
}
