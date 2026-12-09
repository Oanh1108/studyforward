import { BOOK_LESSON_CONTENT } from './book-lessons.js';
export interface KeyTerm {
  term: string;
  ipa?: string;
  meaning: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

/** What a learner actually studies in a lesson; the title and subtitle only describe it. */
export interface LessonContent {
  /** The sentence practised in the listen / speak / dictation steps. */
  sentence: { text: string; meaning: string };
  keyTerms: KeyTerm[];
  quiz: QuizQuestion[];
}

/** Content for the seeded lessons, keyed by lesson id. Applied to lessons that have none yet. */
export const DEFAULT_LESSON_CONTENT: Record<string, LessonContent> = {
  ...BOOK_LESSON_CONTENT,

  'les-1': {
    sentence: {
      text: "Hi, I'm Anna, a marketing manager with five years of experience in digital campaigns.",
      meaning: 'Xin chào, tôi là Anna, quản lý marketing với năm năm kinh nghiệm về các chiến dịch kỹ thuật số.',
    },
    keyTerms: [
      { term: 'elevator pitch', ipa: '/ˈel.ɪ.veɪ.tər pɪtʃ/', meaning: 'Bài giới thiệu rất ngắn (khoảng 30 giây) về bản thân hoặc ý tưởng.' },
      { term: 'background', ipa: '/ˈbæk.ɡraʊnd/', meaning: 'Nền tảng, kinh nghiệm và học vấn của một người.' },
      { term: 'I specialize in…', meaning: 'Tôi chuyên về… (dùng để nói lĩnh vực mạnh nhất của bạn).' },
    ],
    quiz: [
      {
        question: 'Which opening works best for a 30-second elevator pitch?',
        options: [
          'My name is Anna. I have many hobbies and I like many things.',
          "Hi, I'm Anna. I help companies grow online through data-driven marketing.",
          "Um, I don't really know what to say about myself.",
        ],
        correctIndex: 1,
        explanation: 'Câu B nêu rõ tên, vai trò và giá trị bạn mang lại chỉ trong một câu, đúng tinh thần của elevator pitch.',
      },
      {
        question: 'How should you end an elevator pitch?',
        options: [
          'With a long list of your weaknesses.',
          'With an apology for taking their time.',
          'With a clear next step, such as offering to connect.',
        ],
        correctIndex: 2,
        explanation: 'Kết bằng một bước tiếp theo cụ thể (ví dụ xin kết nối) giúp người nghe biết họ nên làm gì.',
      },
    ],
  },

  'les-2': {
    sentence: {
      text: 'Thank you for your email; I will send you the updated report by Friday.',
      meaning: 'Cảm ơn email của bạn; tôi sẽ gửi báo cáo cập nhật cho bạn trước thứ Sáu.',
    },
    keyTerms: [
      { term: 'attached', ipa: '/əˈtætʃt/', meaning: 'Đính kèm (I have attached the file: tôi đã đính kèm tệp).' },
      { term: 'follow up', meaning: 'Nhắn lại để nhắc hoặc theo dõi một việc đã trao đổi.' },
      { term: 'Best regards,', meaning: 'Trân trọng, (cách kết thư lịch sự, phổ biến trong công việc).' },
    ],
    quiz: [
      {
        question: 'Which subject line is the clearest?',
        options: ['Hi', 'Question', 'Budget approval needed by Friday – Q3 campaign'],
        correctIndex: 2,
        explanation: 'Tiêu đề tốt nêu rõ nội dung và thời hạn để người nhận biết ngay việc cần làm.',
      },
      {
        question: 'Which closing is the most appropriate for a business email?',
        options: ['See ya!', 'Best regards,', 'Whatever, bye.'],
        correctIndex: 1,
        explanation: '"Best regards," lịch sự và trung tính, phù hợp hầu hết email công việc.',
      },
    ],
  },

  'les-3': {
    sentence: {
      text: 'I understand your concerns; could we meet in the middle?',
      meaning: 'Tôi hiểu mối lo của bạn; liệu chúng ta có thể thỏa hiệp ở mức giữa không?',
    },
    keyTerms: [
      { term: 'compromise', ipa: '/ˈkɒm.prə.maɪz/', meaning: 'Thỏa hiệp: mỗi bên nhượng bộ một chút để đạt thỏa thuận.' },
      { term: 'meet in the middle', meaning: 'Gặp nhau ở giữa, cùng nhượng bộ để tìm điểm chung.' },
      { term: 'terms', ipa: '/tɜːmz/', meaning: 'Điều khoản, điều kiện của một thỏa thuận.' },
    ],
    quiz: [
      {
        question: 'A client asks for a 20% discount. You can only give 10%. What is the best reply?',
        options: [
          "No. That's impossible.",
          'Fine, you can have whatever you want.',
          'I can offer 10% if we sign a longer contract. Would that work?',
        ],
        correctIndex: 2,
        explanation: 'Câu C không từ chối thẳng, đưa ra đề nghị cụ thể và hỏi ý đối tác, đúng tinh thần thương lượng.',
      },
      {
        question: 'What does "meet in the middle" mean?',
        options: [
          'Each side gives up a little to reach an agreement.',
          'One side gets everything it asked for.',
          'Stop the meeting halfway.',
        ],
        correctIndex: 0,
        explanation: '"Meet in the middle" là cùng nhượng bộ một phần để đạt được thỏa thuận chung.',
      },
    ],
  },

  'les-4': {
    sentence: {
      text: 'If I had known about the delay, I would have called the client.',
      meaning: 'Nếu tôi biết về sự chậm trễ, tôi đã gọi cho khách hàng rồi.',
    },
    keyTerms: [
      { term: 'second conditional', meaning: 'Điều kiện loại 2: giả định không có thật ở hiện tại. If + quá khứ đơn, would + V.' },
      { term: 'third conditional', meaning: 'Điều kiện loại 3: giả định trái với quá khứ. If + had + V3, would have + V3.' },
      { term: 'mixed conditional', meaning: 'Điều kiện hỗn hợp: điều kiện ở quá khứ nhưng kết quả ở hiện tại (hoặc ngược lại).' },
    ],
    quiz: [
      {
        question: 'If I ___ more time, I would learn another language.',
        options: ['have', 'had', 'would have'],
        correctIndex: 1,
        explanation: 'Điều kiện loại 2 dùng quá khứ đơn ở mệnh đề If: "If I had more time…".',
      },
      {
        question: 'If she ___ the email earlier, she would have avoided the mistake.',
        options: ['read', 'would read', 'had read'],
        correctIndex: 2,
        explanation: 'Điều kiện loại 3 dùng quá khứ hoàn thành ở mệnh đề If: "If she had read…".',
      },
      {
        question: 'Which sentence is a second conditional?',
        options: [
          'If it rains, we will stay at home.',
          'If I were the manager, I would change the schedule.',
          'If we had left earlier, we would have arrived on time.',
        ],
        correctIndex: 1,
        explanation: 'Câu B giả định không có thật ở hiện tại (I were the manager… I would change…).',
      },
    ],
  },

  'les-5': {
    sentence: {
      text: 'We need to launch a campaign that will boost brand awareness and close more deals.',
      meaning: 'Chúng ta cần triển khai một chiến dịch giúp tăng độ nhận diện thương hiệu và chốt được nhiều thương vụ hơn.',
    },
    keyTerms: [
      { term: 'boost brand awareness', meaning: 'Tăng độ nhận diện thương hiệu.' },
      { term: 'close a deal', meaning: 'Chốt một thương vụ, ký được hợp đồng.' },
      { term: 'target audience', ipa: '/ˈtɑː.ɡɪt ˈɔː.di.əns/', meaning: 'Đối tượng khách hàng mục tiêu.' },
      { term: 'market share', meaning: 'Thị phần.' },
    ],
    quiz: [
      {
        question: 'Our goal is to increase our ___ in the Asian market.',
        options: ['share market', 'market share', 'market sharing'],
        correctIndex: 1,
        explanation: '"Market share" (thị phần) là cụm cố định, không đảo thứ tự.',
      },
      {
        question: 'She finally ___ the deal after three meetings.',
        options: ['made', 'did', 'closed'],
        correctIndex: 2,
        explanation: 'Collocation đúng là "close a deal" (chốt thương vụ).',
      },
    ],
  },

  'les-6': {
    sentence: {
      text: "I'm sorry for the inconvenience; let me see how I can fix this for you right away.",
      meaning: 'Tôi xin lỗi vì sự bất tiện; để tôi xem cách xử lý việc này cho bạn ngay.',
    },
    keyTerms: [
      { term: 'inconvenience', ipa: '/ˌɪn.kənˈviː.ni.əns/', meaning: 'Sự bất tiện, phiền toái.' },
      { term: 'resolve', ipa: '/rɪˈzɒlv/', meaning: 'Giải quyết (một vấn đề, khiếu nại).' },
      { term: "I'll take care of this.", meaning: 'Tôi sẽ lo việc này (cho thấy bạn chủ động xử lý).' },
    ],
    quiz: [
      {
        question: 'A customer is angry about a late delivery. What is the best first response?',
        options: [
          "It's not our fault.",
          'Please calm down.',
          "I'm very sorry about the delay. Let me check your order right now.",
        ],
        correctIndex: 2,
        explanation: 'Xin lỗi và cam kết hành động ngay giúp hạ nhiệt khách hàng; tránh đổ lỗi hoặc bảo họ bình tĩnh.',
      },
      {
        question: 'Which phrase shows that you will take action?',
        options: [
          "That's not my department.",
          "I'll take care of this personally.",
          'You should call back later.',
        ],
        correctIndex: 1,
        explanation: '"I\'ll take care of this personally" thể hiện bạn chịu trách nhiệm xử lý.',
      },
    ],
  },

  'les-a1-1': {
    sentence: {
      text: 'Hello, my name is Linh. Nice to meet you.',
      meaning: 'Xin chào, tên tôi là Linh. Rất vui được gặp bạn.',
    },
    keyTerms: [
      { term: 'Nice to meet you.', meaning: 'Rất vui được gặp bạn.' },
      { term: 'How are you?', meaning: 'Bạn khỏe không? (câu hỏi thăm thông dụng).' },
      { term: 'See you later.', meaning: 'Hẹn gặp lại.' },
    ],
    quiz: [
      {
        question: 'Someone asks, "How are you?" What is the best answer?',
        options: ['My name is fine.', "I'm fine, thank you. And you?", 'Yes, I am.'],
        correctIndex: 1,
        explanation: 'Trả lời ngắn gọn, cảm ơn và hỏi lại là cách tự nhiên nhất.',
      },
      {
        question: 'Which greeting is suitable in the morning?',
        options: ['Good morning.', 'Good night.', 'Good evening.'],
        correctIndex: 0,
        explanation: '"Good morning" dùng để chào vào buổi sáng.',
      },
    ],
  },

  'les-a2-1': {
    sentence: {
      text: 'I usually start work at nine and have lunch with my colleagues at noon.',
      meaning: 'Tôi thường bắt đầu làm việc lúc chín giờ và ăn trưa cùng đồng nghiệp lúc mười hai giờ.',
    },
    keyTerms: [
      { term: 'colleague', ipa: '/ˈkɒl.iːɡ/', meaning: 'Đồng nghiệp.' },
      { term: 'commute', ipa: '/kəˈmjuːt/', meaning: 'Quãng đường đi lại giữa nhà và nơi làm việc; hoặc việc đi làm hằng ngày.' },
      { term: 'usually', ipa: '/ˈjuː.ʒu.ə.li/', meaning: 'Thường xuyên (trạng từ chỉ tần suất).' },
    ],
    quiz: [
      {
        question: 'She ___ to work by bus every day.',
        options: ['go', 'going', 'goes'],
        correctIndex: 2,
        explanation: 'Chủ ngữ ngôi thứ ba số ít (she) ở thì hiện tại đơn dùng "goes".',
      },
      {
        question: 'Which word means the trip between home and work?',
        options: ['commute', 'schedule', 'deadline'],
        correctIndex: 0,
        explanation: '"Commute" là quãng đường đi lại giữa nhà và nơi làm việc.',
      },
    ],
  },

  'les-biz-1': {
    sentence: {
      text: 'Today I will walk you through our three strategic priorities for the next quarter.',
      meaning: 'Hôm nay tôi sẽ trình bày cho các bạn ba ưu tiên chiến lược của chúng ta trong quý tới.',
    },
    keyTerms: [
      { term: 'walk you through', meaning: 'Trình bày, hướng dẫn từng bước cho ai.' },
      { term: 'strategic priority', meaning: 'Ưu tiên chiến lược.' },
      { term: 'key takeaway', meaning: 'Ý chính người nghe cần nhớ sau buổi trình bày.' },
    ],
    quiz: [
      {
        question: 'What is the best way to open an executive presentation?',
        options: [
          'Apologize for being unprepared.',
          'State the objective and the decision you need.',
          'Read every slide word for word.',
        ],
        correctIndex: 1,
        explanation: 'Lãnh đạo cần biết ngay mục tiêu và quyết định cần họ đưa ra.',
      },
      {
        question: 'What is a "key takeaway"?',
        options: [
          'The main point you want the audience to remember.',
          'A snack served during the meeting.',
          'A technical error on a slide.',
        ],
        correctIndex: 0,
        explanation: '"Key takeaway" là ý chính bạn muốn khán giả mang về sau buổi trình bày.',
      },
    ],
  },

  'les-a1-2': {
    sentence: {
      text: 'I have two notebooks and a blue pen in my bag.',
      meaning: 'Tôi có hai cuốn sổ tay và một cây bút xanh trong cặp.',
    },
    keyTerms: [
      { term: 'notebook', ipa: '/ˈnəʊt.bʊk/', meaning: 'Cuốn sổ tay, vở ghi chép.' },
      { term: 'schedule', ipa: '/ˈʃed.juːl/', meaning: 'Lịch trình, thời khóa biểu.' },
      { term: 'receipt', ipa: '/rɪˈsiːt/', meaning: 'Hóa đơn, biên lai.' },
    ],
    quiz: [
      {
        question: 'Which item do you use to write notes?',
        options: ['A pen', 'A window', 'A chair'],
        correctIndex: 0,
        explanation: '"A pen" là cây bút dùng để viết ghi chú.',
      },
      {
        question: 'Choose the correct plural form: "I have three ___."',
        options: ['book', 'books', 'bookes'],
        correctIndex: 1,
        explanation: 'Danh từ số nhiều thông thường thêm "-s": "three books".',
      },
    ],
  },

  'les-a1-3': {
    sentence: {
      text: 'She is an engineer, and she works in a modern office.',
      meaning: 'Cô ấy là một kỹ sư, và cô ấy làm việc trong một văn phòng hiện đại.',
    },
    keyTerms: [
      { term: 'am / is / are', meaning: 'Động từ To Be ở thì hiện tại đơn (I am, he/she/it is, you/we/they are).' },
      { term: 'every day', meaning: 'Mỗi ngày (dấu hiệu quen thuộc của thì hiện tại đơn).' },
      { term: 'usually', ipa: '/ˈjuː.ʒu.ə.li/', meaning: 'Thường xuyên.' },
    ],
    quiz: [
      {
        question: 'Choose the right form: "They ___ ready for the class."',
        options: ['is', 'am', 'are'],
        correctIndex: 2,
        explanation: 'Chủ ngữ số nhiều "They" đi với động từ "are".',
      },
      {
        question: 'Which sentence is in the Present Simple tense?',
        options: ['He drinks coffee every morning.', 'He drank coffee yesterday.', 'He will drink coffee tomorrow.'],
        correctIndex: 0,
        explanation: '"He drinks coffee every morning." diễn tả thói quen ở thì hiện tại đơn.',
      },
    ],
  },

  'les-a1-4': {
    sentence: {
      text: 'Could I have a cup of iced coffee and a sandwich, please?',
      meaning: 'Cho tôi một ly cà phê đá và một chiếc bánh mì kẹp nhé?',
    },
    keyTerms: [
      { term: 'Could I have…?', meaning: 'Cho tôi gọi… (cách gọi món lịch sự).' },
      { term: 'for here or to go', meaning: 'Dùng tại quán hay mang đi.' },
      { term: 'the bill / the check', meaning: 'Hóa đơn tính tiền.' },
    ],
    quiz: [
      {
        question: 'What does "to go" mean at a café?',
        options: ['To take the food/drink away with you', 'To wash the dishes', 'To sit near the door'],
        correctIndex: 0,
        explanation: '"To go" nghĩa là mua mang đi thay vì dùng tại chỗ.',
      },
      {
        question: 'Which phrase is polite when ordering?',
        options: ['Give me water!', 'I would like a glass of water, please.', 'Water now.'],
        correctIndex: 1,
        explanation: '"I would like ..., please." là cách gọi món lịch sự và tự nhiên.',
      },
    ],
  },

  'les-a2-2': {
    sentence: {
      text: 'Yesterday I finished my project early and visited my grandparents.',
      meaning: 'Hôm qua tôi hoàn thành dự án sớm và đến thăm ông bà của mình.',
    },
    keyTerms: [
      { term: 'last week', meaning: 'Tuần trước (dấu hiệu của thì quá khứ đơn).' },
      { term: 'went / saw / took', meaning: 'Các động từ bất quy tắc phổ biến (quá khứ của go, see, take).' },
      { term: 'Did you…?', meaning: 'Mẫu câu hỏi trong thì quá khứ đơn.' },
    ],
    quiz: [
      {
        question: 'Choose the past form: "We ___ a great movie last night."',
        options: ['watch', 'watched', 'watching'],
        correctIndex: 1,
        explanation: 'Với "last night" ở quá khứ đơn, động từ có quy tắc thêm "-ed": "watched".',
      },
      {
        question: 'What is the past tense of "go"?',
        options: ['goed', 'gone', 'went'],
        correctIndex: 2,
        explanation: '"Go" là động từ bất quy tắc, dạng quá khứ đơn là "went".',
      },
    ],
  },

  'les-a2-3': {
    sentence: {
      text: 'Excuse me, how do I get to the nearest train station from here?',
      meaning: 'Xin lỗi, từ đây tôi đi đến ga tàu gần nhất bằng cách nào vậy?',
    },
    keyTerms: [
      { term: 'go straight', meaning: 'Đi thẳng.' },
      { term: 'turn left / turn right', meaning: 'Rẽ trái / rẽ phải.' },
      { term: 'check in', meaning: 'Làm thủ tục nhận phòng khách sạn hoặc lên máy bay.' },
    ],
    quiz: [
      {
        question: 'Which phrase asks for directions politely?',
        options: ['Where station?', 'Excuse me, how can I get to the museum?', 'Walk there now!'],
        correctIndex: 1,
        explanation: 'Mở đầu bằng "Excuse me, how can I get to...?" vừa lịch sự vừa rõ ràng.',
      },
      {
        question: 'What do you do when you arrive at a hotel?',
        options: ['Check in at the front desk', 'Board the plane', 'Order a taxi'],
        correctIndex: 0,
        explanation: 'Khi đến khách sạn, bạn làm thủ tục nhận phòng ("check in") tại quầy lễ tân.',
      },
    ],
  },

  'les-a2-4': {
    sentence: {
      text: 'Are you free this Saturday afternoon? Let’s meet at the central café.',
      meaning: 'Chiều thứ Bảy này bạn có rảnh không? Hẹn gặp nhau ở quán cà phê trung tâm nhé.',
    },
    keyTerms: [
      { term: 'Are you free…?', meaning: 'Bạn có rảnh vào lúc… không?' },
      { term: 'Let’s meet at…', meaning: 'Hãy gặp nhau ở…' },
      { term: 'Sounds great!', meaning: 'Nghe tuyệt đấy! (cách đồng ý tự nhiên).' },
    ],
    quiz: [
      {
        question: 'How can you warmly accept an invitation?',
        options: ['Sounds great! See you at 3.', 'No time.', 'I ignore it.'],
        correctIndex: 0,
        explanation: '"Sounds great!" thể hiện sự hào hứng đồng ý một lời mời.',
      },
      {
        question: 'What does "reschedule" mean?',
        options: ['Cancel forever', 'Move an appointment to a new time', 'Arrive very late'],
        correctIndex: 1,
        explanation: '"Reschedule" nghĩa là dời lịch hẹn sang một thời điểm khác.',
      },
    ],
  },

  'les-b2-2': {
    sentence: {
      text: 'While remote work increases flexibility, clear communication remains essential for team alignment.',
      meaning: 'Mặc dù làm việc từ xa tăng tính linh hoạt, giao tiếp rõ ràng vẫn rất thiết yếu để cả nhóm đi cùng hướng.',
    },
    keyTerms: [
      { term: 'on the other hand', meaning: 'Mặt khác (dùng khi nêu góc nhìn đối lập).' },
      { term: 'evidence suggests that…', meaning: 'Bằng chứng cho thấy rằng…' },
      { term: 'in conclusion', meaning: 'Tóm lại, kết luận lại.' },
    ],
    quiz: [
      {
        question: 'Which connector introduces a contrasting point smoothly?',
        options: ['However,', 'Firstly,', 'For example,'],
        correctIndex: 0,
        explanation: '"However," dùng để chuyển sang ý tương phản một cách mạch lạc.',
      },
      {
        question: 'What makes an argument persuasive?',
        options: ['Repeating the same sentence', 'Clear claim backed by concrete examples', 'Using vague words'],
        correctIndex: 1,
        explanation: 'Lập luận thuyết phục cần luận điểm rõ ràng đi kèm ví dụ hoặc số liệu cụ thể.',
      },
    ],
  },

  'les-b2-3': {
    sentence: {
      text: 'Sales rose steadily by twelve percent in the third quarter compared with last year.',
      meaning: 'Doanh số tăng đều 12 phần trăm trong quý ba so với năm ngoái.',
    },
    keyTerms: [
      { term: 'rise steadily', meaning: 'Tăng trưởng đều đặn.' },
      { term: 'account for', meaning: 'Chiếm tỉ trọng (bao nhiêu phần trăm).' },
      { term: 'compared with', meaning: 'So với.' },
    ],
    quiz: [
      {
        question: 'Which phrase means "increase quickly and sharply"?',
        options: ['Drop slightly', 'Surge rapidly', 'Remain flat'],
        correctIndex: 1,
        explanation: '"Surge rapidly" diễn tả mức tăng nhanh và mạnh trên biểu đồ.',
      },
      {
        question: 'What does "remain stable" describe?',
        options: ['No major change over time', 'A sudden crash', 'A record high'],
        correctIndex: 0,
        explanation: '"Remain stable" nghĩa là giữ nguyên ổn định, ít biến động.',
      },
    ],
  },

  'les-b2-4': {
    sentence: {
      text: 'We need to figure out how to carry out the launch without going over budget.',
      meaning: 'Chúng ta cần tìm cách triển khai đợt ra mắt mà không vượt quá ngân sách.',
    },
    keyTerms: [
      { term: 'figure out', meaning: 'Tìm ra cách giải quyết hoặc hiểu rõ vấn đề.' },
      { term: 'carry out', meaning: 'Tiến hành, thực hiện (một kế hoạch hoặc khảo sát).' },
      { term: 'put off', meaning: 'Trì hoãn.' },
    ],
    quiz: [
      {
        question: 'Which phrasal verb means "postpone"?',
        options: ['Put off', 'Look up', 'Turn on'],
        correctIndex: 0,
        explanation: '"Put off" đồng nghĩa với "postpone" (trì hoãn).',
      },
      {
        question: 'Choose the best meaning of "look into":',
        options: ['Throw away', 'Investigate or examine carefully', 'Celebrate'],
        correctIndex: 1,
        explanation: '"Look into" có nghĩa là tìm hiểu, xem xét kỹ một vấn đề.',
      },
    ],
  },

  'les-biz-2': {
    sentence: {
      text: 'Before we wrap up, let’s confirm the action items and owners for each milestone.',
      meaning: 'Trước khi kết thúc, hãy chốt lại các đầu việc và người phụ trách cho từng cột mốc.',
    },
    keyTerms: [
      { term: 'agenda', ipa: '/əˈdʒen.də/', meaning: 'Chương trình nghị sự, danh sách nội dung cuộc họp.' },
      { term: 'action item', meaning: 'Đầu việc cụ thể cần thực hiện sau cuộc họp.' },
      { term: 'wrap up', meaning: 'Tổng kết và khép lại cuộc họp.' },
    ],
    quiz: [
      {
        question: 'What should every effective business meeting end with?',
        options: ['Clear action items, owners, and deadlines', 'New unrelated topics', 'No summary at all'],
        correctIndex: 0,
        explanation: 'Cuộc họp hiệu quả luôn kết thúc bằng đầu việc rõ ràng, người phụ trách và hạn chót.',
      },
      {
        question: 'What does "stick to the agenda" mean?',
        options: ['Cancel the meeting', 'Follow the planned topics on time', 'Take a break'],
        correctIndex: 1,
        explanation: '"Stick to the agenda" là bám sát các nội dung đã lên lịch.',
      },
    ],
  },

  'les-biz-3': {
    sentence: {
      text: 'Please review the payment terms and renewal clause before signing the agreement.',
      meaning: 'Vui lòng xem kỹ điều khoản thanh toán và điều khoản gia hạn trước khi ký thỏa thuận.',
    },
    keyTerms: [
      { term: 'clause', ipa: '/klɔːz/', meaning: 'Điều khoản trong hợp đồng.' },
      { term: 'renewal', ipa: '/rɪˈnjuː.əl/', meaning: 'Sự gia hạn hợp đồng.' },
      { term: 'mutual agreement', meaning: 'Thỏa thuận chung của hai bên.' },
    ],
    quiz: [
      {
        question: 'What does "confidentiality clause" protect?',
        options: ['Sensitive company information', 'Office furniture', 'Lunch breaks'],
        correctIndex: 0,
        explanation: 'Điều khoản bảo mật ("confidentiality clause") bảo vệ thông tin nhạy cảm giữa các bên.',
      },
      {
        question: 'Which word means "official written promise between two parties"?',
        options: ['Greeting', 'Agreement', 'Brochure'],
        correctIndex: 1,
        explanation: '"Agreement" là bản thỏa thuận chính thức giữa hai bên.',
      },
    ],
  },

  'les-biz-4': {
    sentence: {
      text: 'In summary, adopting the new workflow will cut processing time by twenty percent.',
      meaning: 'Tóm lại, áp dụng quy trình mới sẽ giảm 20 phần trăm thời gian xử lý.',
    },
    keyTerms: [
      { term: 'executive summary', meaning: 'Bản tóm tắt ngắn gọn dành cho cấp quản lý.' },
      { term: 'next steps', meaning: 'Các bước triển khai tiếp theo.' },
      { term: 'bottleneck', meaning: 'Điểm nghẽn làm chậm quy trình.' },
    ],
    quiz: [
      {
        question: 'Where should the key conclusion appear in an executive summary?',
        options: ['Right at the beginning', 'Hidden on page ten', 'Only in the appendix'],
        correctIndex: 0,
        explanation: 'Bản tóm tắt cho lãnh đạo nên đưa kết luận và đề xuất chính lên ngay đầu.',
      },
      {
        question: 'What is a "bottleneck" in a workflow?',
        options: ['A fast shortcut', 'A final bonus', 'A step that slows down the whole process'],
        correctIndex: 2,
        explanation: '"Bottleneck" là nút thắt cổ chai gây chậm trễ toàn bộ quy trình.',
      },
    ],
  },
};
