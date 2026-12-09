import type { LearningPathItem } from './learningPathsApi';

type Kind = LearningPathItem['type'];
export interface TemplateStep {
  title: string;
  type: Kind;
  referenceId?: string;
}
export interface TemplateSection {
  title: string;
  items: TemplateStep[];
}
export interface CourseTemplate {
  id: string;
  title: string;
  description: string;
  goal: string;
  expectedLevel: string;
  tag: string;
  sections: TemplateSection[];
}

/** The AI conversations the app has, by id: a talking lesson points to the one that matches its topic. */
const SCENARIO_NAME: Record<string, string> = {
  meeting: 'Làm quen',
  shopping: 'Mua sắm',
  restaurant: 'Nhà hàng',
  directions: 'Hỏi đường',
  hotel: 'Khách sạn',
  airport: 'Sân bay',
  interview: 'Phỏng vấn xin việc',
};
export const TEMPLATE_SCENARIOS = Object.keys(SCENARIO_NAME);

/** [label in the book, what it covers, the AI conversation to practise it with, when there is one] */
type Session = [label: string, topic: string, scenario?: keyof typeof SCENARIO_NAME];

/**
 * Each session of a book is a lesson of the Courses page (ids gt-a2-01…, gt-b2-01…, in the book's order), so the
 * step opens that lesson and the learner studies it there. A session that has an AI conversation gets one more step.
 */
function sessions(prefix: 'gt-a2' | 'gt-b2', firstNumber: number, list: Session[]): TemplateStep[] {
  return list.flatMap(([label, topic, scenario], i) => {
    const id = `${prefix}-${String(firstNumber + i).padStart(2, '0')}`;
    const steps: TemplateStep[] = [{ title: `${label} · ${topic}`, type: 'lesson', referenceId: id }];
    if (scenario) steps.push({ title: `${label} · Hội thoại với AI: ${SCENARIO_NAME[scenario]}`, type: 'communication' });
    return steps;
  });
}

/** From the course outline in the A2 book: 19 lessons and 6 grammar catch-up lessons, in the book's order. */
const A2_SECTIONS: TemplateSection[] = [
  {
    title: 'Level 1 · Tiếng Anh căn bản (Buổi 1–8)',
    items: sessions('gt-a2', 1, [
      ['Buổi 1', 'Phiên âm IPA: nguyên âm'],
      ['Buổi 2', 'Phiên âm IPA: phụ âm'],
      ['Buổi 3', 'Làm quen, giới thiệu bản thân, đọc số', 'meeting'],
      ['Phụ đạo 1', 'Thì Hiện tại đơn'],
      ['Buổi 4', 'Đọc giờ, ngày tháng, các mùa'],
      ['Buổi 5', 'Học tiếng Anh qua bài hát'],
      ['Phụ đạo 2', 'Thì Quá khứ đơn'],
      ['Buổi 6', 'Đi mua đồ, giới từ chỉ nơi chốn', 'shopping'],
      ['Buổi 7', 'Đi ăn ngoài, mạo từ a/an/the', 'restaurant'],
      ['Phụ đạo 3', 'Thì Tương lai đơn và Tương lai gần'],
      ['Buổi 8', 'Nói về gia đình, đại từ'],
    ]),
  },
  {
    title: 'Level 2 · Tiếng Anh cho giao tiếp hằng ngày (Buổi 9–17)',
    items: sessions('gt-a2', 12, [
      ['Buổi 9', 'Lời mời, giao lưu ngoài xã hội, cảm xúc', 'meeting'],
      ['Buổi 10', 'Kể về một ngày của mình'],
      ['Phụ đạo 4', 'Thì Hiện tại tiếp diễn'],
      ['Buổi 11', 'Thời tiết, trạng từ chỉ cách thức'],
      ['Buổi 12', 'So sánh hơn và so sánh nhất'],
      ['Buổi 13', 'Hỏi đường, phương tiện giao thông', 'directions'],
      ['Phụ đạo 5', 'Hiện tại hoàn thành và Hiện tại hoàn thành tiếp diễn'],
      ['Buổi 14', 'Mua đồ ở cửa hàng tiện lợi và chợ', 'shopping'],
      ['Buổi 15', 'Khách sạn: hỏi chỗ ở, đặt phòng', 'hotel'],
      ['Buổi 16', 'Câu điều kiện loại 1 và từ nối'],
      ['Buổi 17', 'Sân bay: làm thủ tục, nhập cảnh', 'airport'],
      ['Phụ đạo 6', 'Câu mệnh lệnh trong giao tiếp'],
    ]),
  },
  {
    title: 'Level 3 · Tiếng Anh giao tiếp về công việc (Buổi 18–19)',
    items: sessions('gt-a2', 24, [
      ['Buổi 18', 'Kể tên và mô tả công việc'],
      ['Buổi 19', 'Ký hợp đồng, email công việc, gặp khách hàng'],
    ]),
  },
];

/** From the course outline in the B2+ book: 24 lessons and 4 grammar catch-up lessons, in the book's order. */
const B2_SECTIONS: TemplateSection[] = [
  {
    title: 'Chặng 1 · Ôn phát âm và tình huống cần thiết (Day 1–6)',
    items: sessions('gt-b2', 1, [
      ['Day 1', 'Ôn nguyên âm IPA'],
      ['Day 2', 'Ôn phụ âm IPA'],
      ['Day 3', 'Giao tiếp trong tình huống khẩn cấp'],
      ['Day 4', 'Cấu trúc so… that và such… that'],
      ['Phụ đạo 1', 'Hiện tại hoàn thành và Hiện tại hoàn thành tiếp diễn'],
      ['Day 5', 'Hỏi đường, phương hướng', 'directions'],
      ['Day 6', 'Học tiếng Anh qua bài hát'],
    ]),
  },
  {
    title: 'Chặng 2 · Giao tiếp đời sống và văn phòng (Day 7–12)',
    items: sessions('gt-b2', 8, [
      ['Day 7', 'Câu bị động'],
      ['Day 8', 'Nói về cảm xúc của bản thân'],
      ['Day 9', 'Đi ăn ở nhà hàng', 'restaurant'],
      ['Day 10', 'Công việc tại văn phòng'],
      ['Day 11', 'Thực hành nói theo cặp và luyện nghe'],
      ['Day 12', 'Câu điều kiện loại 1 và 2'],
      ['Phụ đạo 2', 'Liên từ trong tiếng Anh'],
    ]),
  },
  {
    title: 'Chặng 3 · Sinh hoạt, sức khỏe và du lịch (Day 13–20)',
    items: sessions('gt-b2', 15, [
      ['Day 13', 'Công việc nhà'],
      ['Day 14', 'Sức khỏe, đi bệnh viện, khám bệnh'],
      ['Day 15', 'Ôn tập ngữ pháp: giải bài tập tổng hợp'],
      ['Day 16', 'Mệnh đề quan hệ'],
      ['Phụ đạo 3', 'Rút gọn mệnh đề quan hệ'],
      ['Day 17', 'Mua sắm quần áo, thời trang', 'shopping'],
      ['Day 18', 'Thuê nhà, đặt phòng', 'hotel'],
      ['Day 19', 'Câu so sánh'],
      ['Day 20', 'Du lịch và các sự cố thường gặp', 'airport'],
      ['Phụ đạo 4', 'Giới từ in / on / at'],
    ]),
  },
  {
    title: 'Chặng 4 · Giao tiếp công việc chuyên nghiệp (Day 21–24)',
    items: sessions('gt-b2', 25, [
      ['Day 21', 'Gặp đối tác và giới thiệu địa điểm tham quan'],
      ['Day 22', 'Nghề nghiệp văn phòng'],
      ['Day 23', 'Giao lưu tại hội chợ thương mại'],
      ['Day 24', 'Phỏng vấn xin việc, nhập cảnh và xuất cảnh', 'interview'],
    ]),
  },
];

export const COURSE_TEMPLATES: CourseTemplate[] = [
  {
    id: 'giao-tiep-a2',
    title: 'Giao tiếp tiếng Anh A2: từ phát âm đến công việc',
    description:
      'Theo giáo trình Giao tiếp A2: 25 bài (19 buổi học và 6 buổi phụ đạo ngữ pháp), chia 3 level. Bấm Học để mở đúng bài trong Khóa học; các buổi có tình huống còn có thêm bài hội thoại với AI.',
    goal: 'Giao tiếp A2',
    expectedLevel: 'A2',
    tag: 'Giao tiếp',
    sections: A2_SECTIONS,
  },
  {
    id: 'giao-tiep-b2plus',
    title: 'Giao tiếp tiếng Anh B2+ (Upper-Intermediate)',
    description:
      'Theo giáo trình Giao tiếp B2+: 28 bài (24 buổi học và 4 buổi phụ đạo ngữ pháp), chia 4 chặng, kết thúc ở giao tiếp công việc và phỏng vấn. Bấm Học để mở đúng bài trong Khóa học.',
    goal: 'Giao tiếp B2+',
    expectedLevel: 'B2+',
    tag: 'Giao tiếp',
    sections: B2_SECTIONS,
  },
];
