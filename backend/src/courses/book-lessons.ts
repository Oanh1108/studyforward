import type { Lesson, SkillType } from './lesson.entity.js';
import type { LessonContent } from './lesson-content.js';

/**
 * Lessons built from the outlines of the two communication books (A2, and B2+ "Upper-Intermediate"): one lesson
 * for each class session of the book, in the book's order. The words, pronunciations and topics come from the
 * books; the practice sentence and quiz are written to match them.
 *
 * A2 lessons are `gt-a2-NN` and B2+ lessons are `gt-b2-NN` (level B2). They come after the older lessons of the
 * same level, and a learning path opens them directly, whether or not the lessons before them are finished.
 */

type Term = [term: string, ipa: string, meaning: string];
type Quiz = [question: string, options: string[], correct: number, explanation: string];

interface Spec {
  title: string;
  subtitle: string;
  skill: SkillType;
  minutes: number;
  sentence: [text: string, meaning: string];
  terms: Term[];
  quiz: Quiz[];
}

function build(prefix: 'gt-a2' | 'gt-b2', level: 'A2' | 'B2', firstOrder: number, units: number[], specs: Spec[]) {
  const lessons: Partial<Lesson>[] = [];
  const content: Record<string, LessonContent> = {};
  specs.forEach((s, i) => {
    const id = `${prefix}-${String(i + 1).padStart(2, '0')}`;
    lessons.push({
      id,
      unit: units[i],
      title: s.title,
      subtitle: s.subtitle,
      durationMin: s.minutes,
      xpReward: 30,
      skill: s.skill,
      level,
      language: 'en',
      orderIndex: firstOrder + i,
    });
    content[id] = {
      sentence: { text: s.sentence[0], meaning: s.sentence[1] },
      keyTerms: s.terms.map(([term, ipa, meaning]) => ({ term, ...(ipa ? { ipa } : {}), meaning })),
      quiz: s.quiz.map(([question, options, correctIndex, explanation]) => ({ question, options, correctIndex, explanation })),
    };
  });
  return { lessons, content };
}

// ---------------------------------------------------------------------------------------------------------------
// A2 book: Level 1 (lessons 1-11), Level 2 (12-23), Level 3 (24-25)
// ---------------------------------------------------------------------------------------------------------------
const A2_SPECS: Spec[] = [
  // ---- Level 1
  {
    title: 'English Vowels: Learn the IPA',
    subtitle: 'Buổi 1 · Làm quen nguyên âm trong bảng phiên âm quốc tế',
    skill: 'speaking',
    minutes: 20,
    sentence: ['Look at the sheep on the ship, and see the cool blue shoes.', 'Nhìn con cừu trên con tàu, và xem đôi giày xanh mát kia.'],
    terms: [
      ['sit', '/sɪt/', 'Ngồi. Nguyên âm /ɪ/ ngắn, khác với /iː/ trong "seat".'],
      ['sheep', '/ʃiːp/', 'Con cừu. Nguyên âm /iː/ kéo dài, môi kéo sang hai bên.'],
      ['look', '/lʊk/', 'Nhìn. Nguyên âm /ʊ/ ngắn, khác với /uː/ trong "blue".'],
      ['blue', '/bluː/', 'Màu xanh. Nguyên âm /uː/ kéo dài, môi tròn.'],
    ],
    quiz: [
      ['Which word has the long vowel /iː/?', ['ship', 'sheep', 'sit'], 1, '"Sheep" /ʃiːp/ có nguyên âm dài /iː/; "ship" và "sit" dùng /ɪ/ ngắn.'],
      ['Which word has the short vowel /ʊ/ as in "look"?', ['cool', 'blue', 'foot'], 2, '"Foot" /fʊt/ dùng /ʊ/ ngắn; "cool" và "blue" dùng /uː/ dài.'],
    ],
  },
  {
    title: 'English Consonants: Learn the IPA',
    subtitle: 'Buổi 2 · Làm quen phụ âm trong bảng phiên âm quốc tế',
    skill: 'speaking',
    minutes: 20,
    sentence: ['This girl has a job at the gym.', 'Cô gái này có một công việc ở phòng tập.'],
    terms: [
      ['job', '/dʒɒb/', 'Công việc. Âm đầu /dʒ/ giống chữ "gi" kéo nhẹ.'],
      ['this', '/ðɪs/', 'Cái này. Âm /ð/: đặt đầu lưỡi giữa hai hàm răng và rung dây thanh.'],
      ['ring', '/rɪŋ/', 'Chiếc nhẫn, tiếng chuông. Âm cuối /ŋ/ phát ra từ mũi, không đọc thành "g".'],
      ['pleasure', '/ˈpleʒə(r)/', 'Niềm vui. Âm /ʒ/ giống /ʃ/ nhưng có rung dây thanh.'],
    ],
    quiz: [
      ['Which word starts with the sound /dʒ/?', ['gym', 'girl', 'give'], 0, '"Gym" /dʒɪm/ bắt đầu bằng /dʒ/; "girl" /ɡɜːl/ bắt đầu bằng /ɡ/.'],
      ['Which word ends with the sound /ŋ/?', ['son', 'sun', 'song'], 2, '"Song" /sɒŋ/ kết thúc bằng /ŋ/; "son" và "sun" kết thúc bằng /n/.'],
    ],
  },
  {
    title: 'Meeting People: Introduce Yourself',
    subtitle: 'Buổi 3 · Giới thiệu bản thân, hỏi thông tin cá nhân và đọc số',
    skill: 'speaking',
    minutes: 25,
    sentence: ['What do you like to do in your free time?', 'Bạn thích làm gì vào thời gian rảnh?'],
    terms: [
      ['sociable', '/ˈsoʊ.ʃə.bəl/', 'Hòa đồng, thích giao tiếp.'],
      ['polite', '/pəˈlaɪt/', 'Lịch sự.'],
      ['formal', '/ˈfɔːr.məl/', 'Trang trọng (dùng khi gặp người lạ hoặc trong công việc).'],
      ['shy', '/ʃaɪ/', 'Nhút nhát, hay ngại.'],
    ],
    quiz: [
      ['Which greeting is the most formal?', ["Hey, what's up?", 'How do you do?', 'Yo!'], 1, '"How do you do?" là lời chào trang trọng khi gặp lần đầu.'],
      ['How do you read 789?', ['Seven hundred eighty-nine', 'Seventy-eight nine', 'Seven eight hundred nine'], 0, '789 đọc là "seven hundred eighty-nine" (như ví dụ trong sách).'],
    ],
  },
  {
    title: 'Present Simple Tense',
    subtitle: 'Phụ đạo 1 · Công thức, dấu hiệu nhận biết thì Hiện tại đơn',
    skill: 'grammar',
    minutes: 20,
    sentence: ['She does yoga every evening.', 'Cô ấy tập yoga mỗi tối.'],
    terms: [
      ['V(s/es)', '', 'Động từ thường: I/we/you/they + V nguyên thể; he/she/it + V(s/es).'],
      ['watch → watches', '', 'Động từ tận cùng o, ch, s, x, sh, z thì thêm -es (go → goes, do → does).'],
      ['study → studies', '', 'Tận cùng là phụ âm + y: đổi y thành i rồi thêm -es (nhưng play → plays).'],
      ['have → has', '', 'Động từ bất quy tắc với he/she/it.'],
    ],
    quiz: [
      ['She ___ yoga every evening.', ['do', 'does', 'doing'], 1, 'Chủ ngữ she dùng "does": She does yoga every evening.'],
      ['What is the present simple of "study" with "she"?', ['studys', 'studyes', 'studies'], 2, 'Phụ âm + y: đổi y thành i rồi thêm -es → studies.'],
    ],
  },
  {
    title: 'Telling the Time and Dates',
    subtitle: 'Buổi 4 · Đọc giờ, ngày tháng và các mùa trong năm',
    skill: 'vocab',
    minutes: 20,
    sentence: ['What time do you go to school or work?', 'Bạn đi học hoặc đi làm lúc mấy giờ?'],
    terms: [
      ["o'clock", '/əˈklɑːk/', 'Giờ đúng: chỉ cần đọc số giờ rồi thêm o\'clock (nine o\'clock = 9:00).'],
      ['January', '/ˈdʒæn.ju.er.i/', 'Tháng Một.'],
      ['February', '/ˈfeb.ru.er.i/', 'Tháng Hai.'],
      ['September', '/sepˈtem.bɚ/', 'Tháng Chín.'],
    ],
    quiz: [
      ['Which question asks about the time you get up?', ['What time do you wake up?', 'What day is it today?', 'What is the date today?'], 0, '"What time do you wake up?" hỏi giờ thức dậy.'],
      ['"What is the date today?" asks about ___.', ['the time', 'the date', 'the weather'], 1, '"The date" là ngày tháng.'],
    ],
  },
  {
    title: 'Learning English Through Songs',
    subtitle: 'Buổi 5 · Học tiếng Anh qua bài hát (giáo trình chỉ nêu tên buổi này)',
    skill: 'listening',
    minutes: 20,
    sentence: ['Listening to songs is a fun way to learn new words.', 'Nghe nhạc là cách học từ mới rất thú vị.'],
    terms: [
      ['lyrics', '/ˈlɪr.ɪks/', 'Lời bài hát.'],
      ['chorus', '/ˈkɔːr.əs/', 'Điệp khúc, phần lặp lại trong bài hát.'],
      ['rhythm', '/ˈrɪð.əm/', 'Nhịp điệu.'],
      ['catchy', '/ˈkætʃ.i/', 'Bắt tai, dễ nhớ.'],
    ],
    quiz: [
      ['The part of a song that repeats is the ___.', ['verse', 'chorus', 'title'], 1, 'Phần lặp lại nhiều lần trong bài hát gọi là "chorus" (điệp khúc).'],
      ['Which word means the words of a song?', ['lyrics', 'rhythm', 'melody'], 0, '"Lyrics" là lời bài hát; "rhythm" là nhịp, "melody" là giai điệu.'],
    ],
  },
  {
    title: 'Past Simple Tense',
    subtitle: 'Phụ đạo 2 · Công thức, dấu hiệu nhận biết thì Quá khứ đơn',
    skill: 'grammar',
    minutes: 20,
    sentence: ['I played football last Sunday.', 'Chủ nhật tuần trước tôi đã chơi bóng đá.'],
    terms: [
      ['look → looked', '', 'Quy tắc chung: thêm -ed (happen → happened, agree → agreed, live → lived).'],
      ['stop → stopped', '', 'Động từ một âm tiết kết thúc bằng nguyên âm + phụ âm: gấp đôi phụ âm rồi thêm -ed (hug → hugged).'],
      ['try → tried', '', 'Phụ âm + y: đổi y thành i rồi thêm -ed (carry → carried, deny → denied).'],
      ['play → played', '', 'Nguyên âm + y: chỉ thêm -ed (stay → stayed, enjoy → enjoyed).'],
    ],
    quiz: [
      ['What is the past simple of "stop"?', ['stoped', 'stopped', 'stoping'], 1, 'Gấp đôi phụ âm cuối: stop → stopped.'],
      ['What is the past simple of "try"?', ['tryed', 'trid', 'tried'], 2, 'Phụ âm + y: đổi y thành i rồi thêm -ed → tried.'],
    ],
  },
  {
    title: 'Shopping: Asking for Help',
    subtitle: 'Buổi 6 · Hỏi giá, hỏi cỡ và nhờ giúp đỡ khi đi mua đồ',
    skill: 'speaking',
    minutes: 25,
    sentence: ["Yes, we've got this T-shirt in your size.", 'Vâng, chúng tôi có chiếc áo thun này đúng cỡ của bạn.'],
    terms: [
      ['price', '/praɪs/', 'Giá cả.'],
      ['discount', '/ˈdɪs.kaʊnt/', 'Giảm giá.'],
      ['market', '/ˈmɑːr.kɪt/', 'Chợ.'],
      ['percent', '/pəˈsent/', 'Phần trăm (20 percent off = giảm 20%).'],
    ],
    quiz: [
      ['The picture is ___ the wall.', ['in', 'at', 'on'], 2, 'Vị trí trên một bề mặt dùng giới từ "on" (như "on the wall", "on the table").'],
      ['They went ___ the zoo yesterday.', ['to', 'into', 'off'], 0, '"To" chỉ đi đến một địa điểm.'],
    ],
  },
  {
    title: 'Eating Out: Ordering Food',
    subtitle: 'Buổi 7 · Gọi món, hỏi thực đơn và dùng mạo từ a/an/the',
    skill: 'speaking',
    minutes: 25,
    sentence: ['Could I have a menu, please?', 'Cho tôi xem thực đơn được không?'],
    terms: [
      ['expensive', '/ɪkˈspen.sɪv/', 'Đắt.'],
      ['cheap', '/tʃiːp/', 'Rẻ.'],
      ['hamburger', '/ˈhæmˌbɜː.ɡɚ/', 'Bánh mì kẹp thịt.'],
      ['lunch', '/lʌntʃ/', 'Bữa trưa.'],
    ],
    quiz: [
      ['He has a dog and a cat. ___ dog is yellow.', ['A', 'The', 'An'], 1, 'Vật đã được nhắc đến trước đó thì dùng "the".'],
      ['Which is a polite way to ask for the menu?', ['Menu!', 'Give menu me.', 'Could I have a menu, please?'], 2, '"Could I have…, please?" là cách xin lịch sự.'],
    ],
  },
  {
    title: 'Future Simple and Near Future',
    subtitle: 'Phụ đạo 3 · Thì Tương lai đơn (will) và Tương lai gần (be going to)',
    skill: 'grammar',
    minutes: 20,
    sentence: ["We'll meet at school tomorrow.", 'Ngày mai chúng ta sẽ gặp nhau ở trường.'],
    terms: [
      ['will', '/wɪl/', 'Dùng cho quyết định hay ý định nảy ra ngay lúc nói (will not = won\'t).'],
      ['tomorrow / soon', '', 'Ngày mai / sớm thôi: trạng từ báo hiệu thì Tương lai đơn.'],
      ['next week / next month', '', 'Tuần tới / tháng tới.'],
      ['promise, hope, expect', '', 'Hứa, hy vọng, mong đợi: các động từ chỉ quan điểm đi với will.'],
    ],
    quiz: [
      ['"Tomorrow" is a sign of the ___.', ['simple future', 'past simple', 'present perfect'], 0, '"Tomorrow" báo hiệu thì Tương lai đơn.'],
      ['"Will not" can be shortened to ___.', ["willn't", "won't", "wont'"], 1, 'Will not = won\'t.'],
    ],
  },
  {
    title: 'Talking About Your Family',
    subtitle: 'Buổi 8 · Từ vựng gia đình, đại từ và tính từ sở hữu',
    skill: 'speaking',
    minutes: 25,
    sentence: ['How many people are there in your family?', 'Gia đình bạn có bao nhiêu người?'],
    terms: [
      ['cousin', '/ˈkʌz.ən/', 'Anh chị em họ.'],
      ['sibling', '/ˈsɪb.lɪŋ/', 'Anh chị em ruột (không phân biệt nam, nữ).'],
      ['father', '/ˈfɑː.ðɚ/', 'Bố, cha.'],
      ['family', '/ˈfæm.əl.i/', 'Gia đình.'],
    ],
    quiz: [
      ["Your mother's sister is your ___.", ['cousin', 'aunt', 'niece'], 1, 'Chị em gái của mẹ là "aunt" (dì).'],
      ['Mr Yamamoto and Ms Griffin ate all of the ice cream by ___.', ['themselves', 'theirselves', 'them'], 0, '"By themselves" (tự họ) dùng đại từ phản thân "themselves".'],
    ],
  },
  // ---- Level 2
  {
    title: 'Invitations and Feelings',
    subtitle: 'Buổi 9 · Mời, nhận lời, từ chối lịch sự và nói về cảm xúc',
    skill: 'speaking',
    minutes: 25,
    sentence: ['Would you like to have dinner with me?', 'Bạn có muốn ăn tối với mình không?'],
    terms: [
      ['graduate', '/ˈɡrædʒ.u.ət/', 'Tốt nghiệp; người đã tốt nghiệp.'],
      ['excited', '/ɪkˈsaɪ.t̬ɪd/', 'Háo hức, phấn khích.'],
      ['ceremony', '/ˈser.ə.moʊ.ni/', 'Buổi lễ.'],
      ['I would love to, thanks.', '', 'Mình rất muốn, cảm ơn bạn. (nhận lời mời)'],
    ],
    quiz: [
      ['Which is a polite way to refuse an invitation?', ['No way.', "I'm sorry; I'm afraid we can't make it.", 'Never.'], 1, 'Xin lỗi và nêu lý do ngắn gọn là cách từ chối lịch sự.'],
      ['Which reply accepts an invitation?', ["That sounds great. I'm in.", "I can't, sorry. I am busy.", "I'm afraid I'm busy."], 0, '"That sounds great. I\'m in." là lời nhận lời.'],
    ],
  },
  {
    title: 'Describing Your Daily Routine',
    subtitle: 'Buổi 10 · Kể một ngày của mình, thói quen và từ chỉ cảm xúc',
    skill: 'speaking',
    minutes: 25,
    sentence: ['What time do you wake up?', 'Bạn thức dậy lúc mấy giờ?'],
    terms: [
      ['leave', '/liːv/', 'Rời đi. Nguyên âm dài /iː/, khác "live" /lɪv/ (sống).'],
      ['university', '/ˌjuː.nɪˈvɜː.sə.ti/', 'Trường đại học.'],
      ['shower', '/ˈʃaʊ.ɚ/', 'Vòi hoa sen; việc tắm.'],
      ['equipment', '/ɪˈkwɪp.mənt/', 'Thiết bị, dụng cụ.'],
    ],
    quiz: [
      ['Which word has the long vowel /iː/?', ['live', 'leave', 'give'], 1, '"Leave" /liːv/ dùng /iː/ dài; "live" /lɪv/ và "give" dùng /ɪ/ ngắn.'],
      ['Which question asks about your morning routine?', ['What time do you wake up?', 'What is the weather like today?', 'How many people are there in your family?'], 0, 'Hỏi giờ thức dậy là hỏi về thói quen buổi sáng.'],
    ],
  },
  {
    title: 'Present Continuous Tense',
    subtitle: 'Phụ đạo 4 · Hành động đang xảy ra tại thời điểm nói',
    skill: 'grammar',
    minutes: 20,
    sentence: ["Please don't make so much noise. I am trying to work.", 'Làm ơn đừng làm ồn quá. Tôi đang cố gắng làm việc.'],
    terms: [
      ['is improving', '', 'Đang tiến bộ: am/is/are + V-ing (Your English is improving).'],
      ["isn't raining", '', 'Không còn mưa nữa: dạng phủ định am/is/are + not + V-ing.'],
      ['now', '/naʊ/', 'Bây giờ: dấu hiệu của thì Hiện tại tiếp diễn.'],
    ],
    quiz: [
      ['Your English ___. How do you learn?', ['is improving', 'are improving', 'improve'], 0, 'English là số ít nên dùng "is improving".'],
      ["Let's go out now. It ___ any more.", ['am raining', "isn't raining", 'raining'], 1, 'Dạng phủ định của thì tiếp diễn: "isn\'t raining".'],
    ],
  },
  {
    title: 'Talking About the Weather',
    subtitle: 'Buổi 11 · Từ vựng thời tiết và trạng từ chỉ cách thức',
    skill: 'speaking',
    minutes: 25,
    sentence: ['He drives his car very slowly in heavy traffic.', 'Anh ấy lái xe rất chậm khi đường đông.'],
    terms: [
      ['weather', '/ˈweð.ər/', 'Thời tiết.'],
      ['sunshine', '/ˈsʌn.ʃaɪn/', 'Ánh nắng.'],
      ['shower', '/ʃaʊər/', 'Cơn mưa rào.'],
      ['carefully', '/ˈker.fəl.i/', 'Một cách cẩn thận (careful + ly; easy → easily; happy → happily).'],
    ],
    quiz: [
      ['Easy + ly → ___', ['easyly', 'easily', 'easly'], 1, 'Tính từ tận cùng y: đổi y thành i rồi thêm -ly → easily.'],
      ['He has a fast car. He drives ___.', ['fastly', 'fasting', 'fast'], 2, '"Fast" vừa là tính từ vừa là trạng từ, không thêm -ly.'],
    ],
  },
  {
    title: 'Comparatives and Superlatives',
    subtitle: 'Buổi 12 · So sánh hơn và so sánh nhất',
    skill: 'grammar',
    minutes: 25,
    sentence: ['My life is busier than before.', 'Cuộc sống của tôi bận rộn hơn trước.'],
    terms: [
      ['older than', '', 'Tính từ ngắn: thêm -er + than (My mom is older than my dad).'],
      ['more humorous than', '', 'Tính từ dài: more + tính từ + than (Jane is more humorous than Mie).'],
      ['the most handsome', '', 'So sánh nhất của tính từ dài: the most + tính từ.'],
      ['far → farther / further', '', 'Dạng bất quy tắc: far → farther/further → the farthest/the furthest.'],
    ],
    quiz: [
      ['Jane is ___ humorous than Mie.', ['more', 'most', 'much'], 0, 'Tính từ dài ở so sánh hơn: more + tính từ + than.'],
      ['He is the ___ handsome in his class.', ['more', 'most', 'much'], 1, 'So sánh nhất của tính từ dài: the most + tính từ.'],
    ],
  },
  {
    title: 'Transport and Asking for Directions',
    subtitle: 'Buổi 13 · Phương tiện, hỏi đường và sự hòa hợp chủ ngữ – động từ',
    skill: 'speaking',
    minutes: 25,
    sentence: ['At the first crossroad, turn to the left.', 'Đến ngã tư đầu tiên thì rẽ trái.'],
    terms: [
      ['vehicle', '/ˈvɪə.kəl/', 'Phương tiện giao thông.'],
      ['station', '/ˈsteɪ.ʃən/', 'Nhà ga, trạm.'],
      ['traffic jam', '/ˈtræf.ɪk ˌdʒæm/', 'Kẹt xe.'],
      ['go down the hill', '/ɡəʊ daʊn ðə hɪl/', 'Đi xuống dốc.'],
    ],
    quiz: [
      ['"You\'re going the wrong way" means ___.', ['you are on the right road', 'you are going in the wrong direction', 'you are very close'], 1, '"Going the wrong way" nghĩa là bạn đang đi sai hướng.'],
      ['The list of tickets ___ on the table.', ['is', 'are', 'be'], 0, 'Chủ ngữ chính là "list" (số ít) nên động từ là "is".'],
    ],
  },
  {
    title: 'Present Perfect Tense',
    subtitle: 'Phụ đạo 5 · Hiện tại hoàn thành và Hiện tại hoàn thành tiếp diễn',
    skill: 'grammar',
    minutes: 25,
    sentence: ['I have studied English for 5 years.', 'Tôi đã học tiếng Anh được 5 năm.'],
    terms: [
      ['already', '/ɔːlˈred.i/', 'Đã… rồi (have/has + already + V3).'],
      ['yet', '/jet/', 'Chưa (I haven\'t finished my meal yet).'],
      ['since', '/sɪns/', 'Kể từ (+ mốc thời gian: since 1998).'],
      ['for', '/fɔːr/', 'Được bao lâu (+ khoảng thời gian: for 5 years).'],
    ],
    quiz: [
      ['We have lived in this town ___ 1998.', ['for', 'since', 'ago'], 1, '"Since" đi với mốc thời gian (1998).'],
      ['"Let\'s go to the new movie downtown." "Thanks, but I ___ it already."', ['have seen', 'saw', 'had seen'], 0, 'Với "already" dùng Hiện tại hoàn thành: have seen.'],
    ],
  },
  {
    title: 'Buying Food in Shops and Markets',
    subtitle: 'Buổi 14 · Hỏi mua đồ ở cửa hàng tiện lợi và chợ (giáo trình chỉ có bài đóng vai)',
    skill: 'speaking',
    minutes: 25,
    sentence: ['How much are these tomatoes, and can I have half a kilo, please?', 'Những quả cà chua này giá bao nhiêu, và cho tôi nửa ký được không?'],
    terms: [
      ['groceries', '/ˈɡroʊ.sɚ.iz/', 'Hàng tạp hóa, thực phẩm mua hằng ngày.'],
      ['kilo', '/ˈkiː.loʊ/', 'Ký (kilôgam).'],
      ['How much…?', '', 'Hỏi giá hoặc số lượng không đếm được.'],
      ['discount', '/ˈdɪs.kaʊnt/', 'Giảm giá.'],
    ],
    quiz: [
      ['To ask the price of one item, you say:', ['How many is this?', 'How much is this?', 'How long is this?'], 1, 'Hỏi giá dùng "How much…?".'],
      ['Can I have two ___ of rice?', ['kilos', 'kilo', 'kiloes'], 0, 'Số nhiều của "kilo" là "kilos".'],
    ],
  },
  {
    title: 'Hotels and Accommodation',
    subtitle: 'Buổi 15 · Hỏi về chỗ ở, đặt phòng và mô tả căn phòng',
    skill: 'speaking',
    minutes: 25,
    sentence: ["I'm looking for somewhere to stay.", 'Tôi đang tìm nơi để ở.'],
    terms: [
      ['guesthouse', '/ˈɡest.haʊs/', 'Nhà nghỉ, nhà trọ cho khách.'],
      ['hostel', '/ˈhɑː.stəl/', 'Nhà nghỉ giá rẻ, thường ngủ chung phòng.'],
      ['campsite', '/ˈkæmp.saɪt/', 'Khu cắm trại.'],
      ['Can you recommend somewhere central?', '', 'Bạn có thể giới thiệu chỗ nào ở trung tâm không?'],
    ],
    quiz: [
      ['Where do you usually sleep in a tent?', ['hotel', 'campsite', 'hostel'], 1, 'Ngủ trong lều là ở khu cắm trại (campsite).'],
      ['Which sentence says the price is too high?', ["It's too expensive for me.", "I'm not keen on sharing a bedroom.", 'Could I have a look at it?'], 0, '"It\'s too expensive for me." nghĩa là giá quá cao với tôi.'],
    ],
  },
  {
    title: 'First Conditional and Linking Words',
    subtitle: 'Buổi 16 · Câu điều kiện loại 1 và các từ nối thường dùng',
    skill: 'grammar',
    minutes: 25,
    sentence: ['If it rains this afternoon, I will stay at home.', 'Nếu chiều nay trời mưa, tôi sẽ ở nhà.'],
    terms: [
      ['if', '/ɪf/', 'Nếu. Loại 1: If + hiện tại đơn, will + động từ nguyên mẫu.'],
      ['unless', '/ənˈles/', 'Trừ khi, nếu không (You\'ll fail in French unless you study harder).'],
      ['will + V', '', 'Kết quả có thể xảy ra ở tương lai.'],
      ['What will you do if…?', '', 'Bạn sẽ làm gì nếu…? (câu hỏi điều kiện loại 1)'],
    ],
    quiz: [
      ["You'll fail in French ___ you study harder.", ['if', 'unless', 'because'], 1, '"Unless" nghĩa là trừ khi, nếu không: bạn sẽ trượt trừ khi học chăm hơn.'],
      ['If it rains this afternoon, I ___ at home.', ['will stay', 'would stay', 'stayed'], 0, 'Điều kiện loại 1: If + hiện tại đơn, will + động từ.'],
    ],
  },
  {
    title: 'At the Airport',
    subtitle: 'Buổi 17 · Làm thủ tục sân bay và nhập cảnh',
    skill: 'speaking',
    minutes: 25,
    sentence: ["What's the purpose of your visit?", 'Mục đích chuyến đi của bạn là gì?'],
    terms: [
      ['luggage', '/ˈlʌɡ.ɪdʒ/', 'Hành lý.'],
      ['visa', '/ˈviː.zə/', 'Thị thực nhập cảnh.'],
      ['passport', '/ˈpæs.pɔːrt/', 'Hộ chiếu.'],
      ['board', '/bɔːrd/', 'Lên (máy bay, tàu).'],
    ],
    quiz: [
      ['At immigration you hear: "What\'s the purpose of your visit?" Best answer:', ['Business and a few days of sightseeing.', 'Yes, I am.', 'Two bags.'], 0, 'Câu hỏi về mục đích nên trả lời mục đích: công tác, du lịch…'],
      ['"Do you have anything to declare?" asks about ___.', ['your name', 'things you must tell customs about', 'your seat'], 1, '"Declare" là khai báo với hải quan.'],
    ],
  },
  {
    title: 'Imperative Sentences',
    subtitle: 'Phụ đạo 6 · Câu mệnh lệnh trong giao tiếp',
    skill: 'grammar',
    minutes: 20,
    sentence: ["Don't be late for the interview.", 'Đừng đến trễ buổi phỏng vấn.'],
    terms: [
      ['Open the door, Lan.', '', 'Mở cửa ra đi, Lan. (câu mệnh lệnh bắt đầu bằng động từ nguyên mẫu)'],
      ["Don't be afraid.", '', 'Đừng sợ. (mệnh lệnh phủ định: Don\'t + V)'],
      ['Take care.', '', 'Bảo trọng nhé.'],
      ['Calm down.', '', 'Bình tĩnh.'],
    ],
    quiz: [
      ['How do you politely ask someone to stand up?', ['Stand up!', 'Stand up, please!', 'You stand!'], 1, 'Thêm "please" làm lời yêu cầu lịch sự.'],
      ['Which sentence means "Đừng sợ"?', ["Don't be afraid.", 'Be afraid not.', 'Not afraid.'], 0, 'Mệnh lệnh phủ định: Don\'t + động từ nguyên mẫu.'],
    ],
  },
  // ---- Level 3
  {
    title: 'Naming and Describing Jobs',
    subtitle: 'Buổi 18 · Kể tên các công việc và mô tả việc mình làm',
    skill: 'speaking',
    minutes: 25,
    sentence: ["I'm unemployed, but I'm looking for a job.", 'Tôi đang thất nghiệp nhưng tôi đang tìm việc.'],
    terms: [
      ['self-employed', '/ˌself.ɪmˈplɔɪd/', 'Tự kinh doanh, làm chủ công việc của mình (Are you self-employed?).'],
      ['unemployed', '/ˌʌn.ɪmˈplɔɪd/', 'Thất nghiệp.'],
      ['retired', '/rɪˈtaɪɚd/', 'Đã nghỉ hưu (My grandfather is retired now).'],
      ['boss', '/bɑːs/', 'Sếp, ông chủ (Who\'s the boss in this company?).'],
    ],
    quiz: [
      ['"My grandfather is retired now." means he ___.', ['no longer works', 'works at home', 'is looking for a job'], 0, '"Retired" là đã nghỉ hưu, không còn đi làm.'],
      ['"Who\'s the boss?" asks about ___.', ['the company name', 'the person in charge', 'the salary'], 1, '"Boss" là người đứng đầu, người quản lý.'],
    ],
  },
  {
    title: 'Communicating at Work: Contracts and Visitors',
    subtitle: 'Buổi 19 · Ký hợp đồng, sắp xếp công việc qua email, gặp khách hàng',
    skill: 'speaking',
    minutes: 25,
    sentence: ["I'm glad the weather is nice for your visit here.", 'Tôi mừng vì thời tiết đẹp cho chuyến thăm của bạn.'],
    terms: [
      ['arrangement', '/əˈreɪndʒ.mənt/', 'Sự sắp xếp, kế hoạch.'],
      ['appointment', '/əˈpɔɪnt.mənt/', 'Cuộc hẹn.'],
      ['journey', '/ˈdʒɜː.ni/', 'Chuyến đi.'],
      ['socialize', '/ˈsoʊ.ʃə.laɪz/', 'Giao lưu, kết nối với mọi người.'],
    ],
    quiz: [
      ['"How do you break the ice?" means how do you ___.', ['start a friendly conversation', 'break something', 'leave early'], 0, '"Break the ice" là phá vỡ sự ngại ngùng ban đầu, bắt chuyện thân thiện.'],
      ['Which sentence welcomes a visitor and mentions the weather?', ['Wait outside.', "I'm glad the weather is nice for your visit here.", 'Who are you?'], 1, 'Câu này chào đón khách và nói về thời tiết, đúng như hội thoại trong sách.'],
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// B2+ book: chặng 1 (lessons 1-7), 2 (8-14), 3 (15-24), 4 (25-28)
// ---------------------------------------------------------------------------------------------------------------
const B2_SPECS: Spec[] = [
  // ---- Chặng 1
  {
    title: 'Reviewing Vowel Sounds',
    subtitle: 'Day 1 · Ôn nguyên âm trong bảng phiên âm IPA',
    skill: 'speaking',
    minutes: 20,
    sentence: ['Look at the sheep, the cool blue shoes and the hot tea.', 'Nhìn con cừu, đôi giày xanh mát và tách trà nóng.'],
    terms: [
      ['ship – sheep', '/ʃɪp/ – /ʃiːp/', 'Cặp từ chỉ khác nhau ở độ dài nguyên âm: /ɪ/ ngắn và /iː/ dài.'],
      ['cook – foot', '/kʊk/ – /fʊt/', 'Nguyên âm /ʊ/ ngắn, môi hơi tròn.'],
      ['blue – shoes – cool', '/bluː/ – /ʃuː/ – /kuːl/', 'Nguyên âm /uː/ kéo dài, môi tròn.'],
    ],
    quiz: [
      ['Which pair differs only in vowel length?', ['ship – sheep', 'ship – shop', 'cat – cut'], 0, '"Ship" /ʃɪp/ và "sheep" /ʃiːp/ chỉ khác độ dài nguyên âm.'],
      ['Which word contains the long vowel /uː/?', ['foot', 'blue', 'look'], 1, '"Blue" /bluː/ dùng /uː/ dài; "foot" và "look" dùng /ʊ/ ngắn.'],
    ],
  },
  {
    title: 'Reviewing Consonant Sounds',
    subtitle: 'Day 2 · Ôn phụ âm trong bảng phiên âm IPA',
    skill: 'speaking',
    minutes: 20,
    sentence: ['I like to feel the light in the morning.', 'Tôi thích cảm nhận ánh sáng vào buổi sáng.'],
    terms: [
      ['this', '/ðɪs/', 'Cái này. Âm /ð/ hữu thanh: đặt lưỡi giữa răng và rung dây thanh.'],
      ['pleasure', '/ˈpleʒə(r)/', 'Niềm vui. Âm /ʒ/ giống /ʃ/ nhưng rung dây thanh.'],
      ['vision', '/ˈvɪʒn/', 'Thị lực, tầm nhìn. Cũng có âm /ʒ/.'],
      ['ring', '/rɪŋ/', 'Chiếc nhẫn, tiếng chuông. Âm cuối /ŋ/ phát ra từ mũi.'],
    ],
    quiz: [
      ['Which word contains /ʒ/?', ['vision', 'visit', 'vegetable'], 0, '"Vision" /ˈvɪʒn/ chứa âm /ʒ/.'],
      ['Which word ends with /ŋ/?', ['rim', 'ring', 'rid'], 1, '"Ring" /rɪŋ/ kết thúc bằng /ŋ/.'],
    ],
  },
  {
    title: 'Communicating in Emergencies',
    subtitle: 'Day 3 · Giao tiếp trong tình huống khẩn cấp (ôn thì Quá khứ đơn)',
    skill: 'speaking',
    minutes: 25,
    sentence: ["No, I didn't get it back.", 'Không, tôi đã không lấy lại được.'],
    terms: [
      ['emergency', '/ɪˈmɝː.dʒən.si/', 'Tình huống khẩn cấp.'],
      ['wallet', '/ˈwɑː.lət/', 'Ví tiền.'],
      ['lost', '/lɔːst/', 'Quá khứ của "lose": đã mất, đã lạc.'],
      ['Did you get it back?', '', 'Bạn có lấy lại được không? (câu hỏi Quá khứ đơn)'],
    ],
    quiz: [
      ['"Did you get it back?" Short answer for "no":', ["No, I didn't.", "No, I don't.", 'Yes, I get.'], 0, 'Câu hỏi với "Did" trả lời bằng "didn\'t".'],
      ['What is the past simple of "lose"?', ['losed', 'loosed', 'lost'], 2, '"Lose" là động từ bất quy tắc: lose → lost → lost.'],
    ],
  },
  {
    title: 'So and Such to Express Results',
    subtitle: 'Day 4 · Cấu trúc so… that và such… that diễn tả kết quả',
    skill: 'grammar',
    minutes: 20,
    sentence: ['He eats so much sugar that he may be a diabetic.', 'Anh ấy ăn nhiều đường đến mức có thể bị tiểu đường.'],
    terms: [
      ['so + adj + that', '', 'Quá… đến nỗi: The film was so boring that I fell asleep.'],
      ['so + many/few/much/little + that', '', 'Dùng "so" với từ chỉ số lượng: so much sugar that…'],
      ['such + (a) + adj + noun + that', '', 'Quá… đến nỗi: It was such a good book that I read it twice.'],
    ],
    quiz: [
      ['He eats ___ much sugar that he may be a diabetic.', ['so', 'such', 'very'], 0, '"So much sugar that…": "so" đi với từ chỉ số lượng.'],
      ['It was ___ a good book that I read it twice.', ['so', 'such', 'very'], 1, '"Such" đi với cụm danh từ: such a good book that…'],
    ],
  },
  {
    title: 'Present Perfect and Present Perfect Continuous',
    subtitle: 'Phụ đạo 1 · Hiện tại hoàn thành và Hiện tại hoàn thành tiếp diễn',
    skill: 'grammar',
    minutes: 25,
    sentence: ["I haven't heard from her for 6 months.", 'Tôi đã không nhận được tin từ cô ấy suốt 6 tháng.'],
    terms: [
      ['since', '/sɪns/', 'Kể từ (+ mốc thời gian: I haven\'t met Jim since last December).'],
      ['for', '/fɔːr/', 'Được bao lâu (+ khoảng thời gian: for 6 months).'],
      ['already / just / ever', '', 'Trạng từ đứng giữa have/has và V3 (I have just decided…).'],
      ['yet', '/jet/', 'Chưa (Have you read this news yet?).'],
    ],
    quiz: [
      ["I haven't met Jim ___ last December.", ['for', 'since', 'ago'], 1, '"Since" đi với mốc thời gian (last December).'],
      ['Have you read this news ___?', ['yet', 'ever', 'since'], 0, '"Yet" đứng cuối câu hỏi Hiện tại hoàn thành, như trong sách.'],
    ],
  },
  {
    title: 'Directions and Transportation',
    subtitle: 'Day 5 · Hỏi và chỉ đường, phương tiện giao thông',
    skill: 'speaking',
    minutes: 25,
    sentence: ['Take the second exit at the roundabout.', 'Đi theo lối ra thứ hai ở vòng xuyến.'],
    terms: [
      ['crossroad', '/ˈkrɒs.rəʊd/', 'Ngã tư (At the first crossroad, turn to the left).'],
      ['roundabout', '/ˈraʊnd.ə.baʊt/', 'Vòng xuyến (Go over the roundabout).'],
      ['T-junction', '/ˈtiː ˌdʒʌŋk.ʃən/', 'Ngã ba hình chữ T (Turn right at the T-junction).'],
      ['go down the hill', '/ɡəʊ daʊn ðə hɪl/', 'Đi xuống dốc.'],
    ],
    quiz: [
      ['Which sentence tells you which way to leave the roundabout?', ['Take the second exit at the roundabout.', "You'll cross some railway lines.", 'Do you have a map?'], 0, '"Take the second exit" chỉ lối ra ở vòng xuyến.'],
      ['"You\'re going the wrong way" means ___.', ['you are going in the right direction', 'you are going in the wrong direction', 'you are very near'], 1, 'Đó là đi sai hướng.'],
    ],
  },
  {
    title: 'Learning English Through Songs',
    subtitle: 'Day 6 · Học tiếng Anh qua bài hát (giáo trình chỉ nêu tên buổi này)',
    skill: 'listening',
    minutes: 20,
    sentence: ['Singing along to songs helps me remember new phrases.', 'Hát theo các bài hát giúp tôi nhớ các cụm từ mới.'],
    terms: [
      ['sing along', '', 'Hát theo (cùng với bài nhạc đang phát).'],
      ['lyrics', '/ˈlɪr.ɪks/', 'Lời bài hát.'],
      ['melody', '/ˈmel.ə.di/', 'Giai điệu.'],
      ['chorus', '/ˈkɔːr.əs/', 'Điệp khúc.'],
    ],
    quiz: [
      ['"Sing along" means ___.', ['sing together with the music', 'stop singing', 'write a song'], 0, '"Sing along" là hát theo bài đang phát.'],
      ['Which word means the tune of a song?', ['lyrics', 'melody', 'chorus'], 1, '"Melody" là giai điệu; "lyrics" là lời bài hát.'],
    ],
  },
  // ---- Chặng 2
  {
    title: 'The Passive Voice',
    subtitle: 'Day 7 · Câu bị động',
    skill: 'grammar',
    minutes: 25,
    sentence: ['My bike was stolen last night.', 'Xe đạp của tôi bị lấy trộm đêm qua.'],
    terms: [
      ['passive voice', '', 'Câu bị động: chủ ngữ là đối tượng chịu tác động của hành động.'],
      ['be + V3 (Vpp)', '', 'Cấu trúc bị động: be + quá khứ phân từ (Vpp/V3).'],
      ['by + agent', '', 'Thêm "by + người làm" khi cần nói ai thực hiện (The floor is cleaned by my mom).'],
    ],
    quiz: [
      ['My mom cleans the floor. → The floor ___ by my mom.', ['is cleaned', 'cleans', 'is cleaning'], 0, 'Hiện tại đơn bị động: is/are + V3.'],
      ['She is making a cake. → A cake ___ by her.', ['is made', 'is being made', 'was making'], 1, 'Hiện tại tiếp diễn bị động: is/are + being + V3.'],
    ],
  },
  {
    title: 'Describing My Feelings',
    subtitle: 'Day 8 · Từ vựng và thành ngữ về cảm xúc',
    skill: 'speaking',
    minutes: 25,
    sentence: ['Tom was over the moon when he knew that he passed the final exam.', 'Tom vui sướng khi biết mình đã đậu kỳ thi cuối kỳ.'],
    terms: [
      ['over the moon', '', 'Rất hạnh phúc, sung sướng.'],
      ['on cloud nine', '', 'Hạnh phúc như ở trên mây.'],
      ['be in a black mood', '', 'Tâm trạng bức bối, dễ nổi cáu.'],
      ['be on edge', '', 'Lo lắng, bồn chồn.'],
    ],
    quiz: [
      ['"On cloud nine" means ___.', ['very happy', 'very tired', 'very angry'], 0, '"On cloud nine" là cực kỳ hạnh phúc.'],
      ['"Be in a black mood" means ___.', ['very pleased', 'irritable and upset', 'sleepy'], 1, '"In a black mood" là tâm trạng bực bội, dễ nổi cáu.'],
    ],
  },
  {
    title: 'Eating Out',
    subtitle: 'Day 9 · Đi ăn ở nhà hàng, đưa ra gợi ý',
    skill: 'speaking',
    minutes: 25,
    sentence: ['So shall we go out for dinner?', 'Vậy chúng ta đi ăn tối ngoài nhé?'],
    terms: [
      ['flavour', '/ˈfleɪ.vɚ/', 'Hương vị.'],
      ['coconut', '/ˈkoʊ.kə.nʌt/', 'Quả dừa.'],
      ['mushroom', '/ˈmʌʃ.ruːm/', 'Nấm.'],
      ['sauce', '/sɑːs/', 'Nước sốt.'],
    ],
    quiz: [
      ['Which phrase makes a suggestion?', ['So shall we go out for dinner?', 'I hate restaurants.', 'The bill, please.'], 0, '"Shall we…?" dùng để gợi ý, rủ rê.'],
      ['A take-away is food that you ___.', ['eat in the restaurant', 'take home to eat', 'cook yourself'], 1, '"Take-away" là món mua mang đi, ăn ở nơi khác.'],
    ],
  },
  {
    title: 'At the Office',
    subtitle: 'Day 10 · Giao tiếp công việc tại văn phòng',
    skill: 'speaking',
    minutes: 25,
    sentence: ['You can contact our customer service department for further information.', 'Bạn có thể liên hệ phòng chăm sóc khách hàng để biết thêm thông tin.'],
    terms: [
      ['sales department', '/seɪlz dɪˈpɑːrt.mənt/', 'Phòng kinh doanh.'],
      ['finance department', '/ˈfaɪ.næns/', 'Phòng tài chính.'],
      ['customer service department', '/ˈkʌs.tə.mɚ ˈsɝː.vɪs/', 'Phòng chăm sóc khách hàng.'],
      ['director', '/dəˈrek.tɚ/', 'Giám đốc.'],
    ],
    quiz: [
      ['"I want to take a day off next Tuesday." means ___.', ['I want a free day', 'I want to start work', 'I want to sign a contract'], 0, '"Take a day off" là xin nghỉ một ngày.'],
      ['Which department deals with customers\' questions?', ['audit', 'customer service', 'finance'], 1, 'Phòng chăm sóc khách hàng (customer service) trả lời thắc mắc của khách.'],
    ],
  },
  {
    title: 'Pair Practice and Listening',
    subtitle: 'Day 11 · Thực hành nói theo cặp và luyện nghe (giáo trình chỉ nêu tên buổi này)',
    skill: 'listening',
    minutes: 25,
    sentence: ['Could you tell me a little more about your plans for the weekend?', 'Bạn có thể kể thêm cho mình về kế hoạch cuối tuần không?'],
    terms: [
      ['Could you tell me…?', '', 'Bạn có thể cho tôi biết… (câu hỏi lịch sự).'],
      ['What about you?', '', 'Còn bạn thì sao? (hỏi lại bạn cùng nói chuyện).'],
      ['That sounds interesting.', '', 'Nghe thú vị đấy. (phản hồi tích cực)'],
      ['Could you repeat that?', '', 'Bạn nhắc lại được không?'],
    ],
    quiz: [
      ['Which phrase asks someone to repeat?', ['Sorry, could you say that again?', 'Never mind.', 'I see it.'], 0, '"Could you say that again?" nhờ người nói nhắc lại lịch sự.'],
      ['"What about you?" is used to ___.', ['end the talk', 'return the question to your partner', 'refuse'], 1, 'Dùng để hỏi lại bạn cùng nói chuyện cùng câu hỏi.'],
    ],
  },
  {
    title: 'Conditional Sentences: Types 1 and 2',
    subtitle: 'Day 12 · Câu điều kiện loại 1 và loại 2',
    skill: 'grammar',
    minutes: 25,
    sentence: ["If I were rich, I'd spend all my time travelling.", 'Nếu tôi giàu, tôi sẽ dành toàn bộ thời gian để đi du lịch.'],
    terms: [
      ['type 1', '', 'If + S + V(s/es), S + will/can/must + V: điều có thể xảy ra (If it rains, we\'ll get wet).'],
      ['type 2', '', 'If + S + V2/V-ed, S + would/could + V: điều không có thật (If I were rich…).'],
      ['unless', '/ənˈles/', 'Trừ khi (Ice melts unless you put it into a fridge).'],
    ],
    quiz: [
      ['If it rains, we ___ wet.', ['would get', "will get", 'got'], 1, 'Điều kiện loại 1: If + hiện tại đơn, will + động từ (we\'ll get wet).'],
      ["If I ___ rich, I'd spend all my time travelling.", ['am', 'was being', 'were'], 2, 'Loại 2 dùng "were" cho mọi ngôi.'],
    ],
  },
  {
    title: 'Conjunctions',
    subtitle: 'Phụ đạo 2 · Liên từ trong tiếng Anh',
    skill: 'grammar',
    minutes: 20,
    sentence: ['I study hard so that I can pass the exam.', 'Tôi học chăm chỉ để có thể đậu kỳ thi.'],
    terms: [
      ['for', '', 'Vì (I decided to consult a doctor, for I was feeling bad).'],
      ['since', '', 'Vì (Since she wanted to pass her exam, she decided to study hard).'],
      ['despite', '/dɪˈspaɪt/', 'Mặc dù + danh từ (Despite my sickness, I went to work).'],
      ['so that', '', 'Để mà (chỉ mục đích).'],
    ],
    quiz: [
      ["Sushi sounds great, ___ it's quite expensive.", ['but', 'so', 'for'], 0, '"But" nối hai ý đối lập.'],
      ['___ my sickness, I went to work.', ['Because of', 'Despite', 'Because'], 1, '"Despite" + danh từ nghĩa là mặc dù.'],
    ],
  },
  // ---- Chặng 3
  {
    title: 'Describing Housework',
    subtitle: 'Day 13 · Từ vựng và cách nói về công việc nhà',
    skill: 'vocab',
    minutes: 20,
    sentence: ['Would you mind helping me wash the car?', 'Bạn có phiền giúp tôi rửa xe không?'],
    terms: [
      ['vacuum the floor', '/ˈvæk.juːm ðə flɔːr/', 'Hút bụi sàn nhà.'],
      ['mop the floor', '/mɒp ðə flɔːr/', 'Lau sàn nhà bằng cây lau.'],
      ['do the laundry', '/duː ðə ˈlɔːn.dri/', 'Giặt đồ.'],
      ['iron the clothes', '/ˈaɪ.ɚn ðə kloʊðz/', 'Ủi quần áo.'],
    ],
    quiz: [
      ['You use a mop to ___.', ['clean the floor', 'cook dinner', 'iron clothes'], 0, '"Mop the floor" là lau sàn nhà.'],
      ['Which phrase means washing clothes?', ['do the dishes', 'do the laundry', 'sweep the floor'], 1, '"Do the laundry" là giặt quần áo; "do the dishes" là rửa bát.'],
    ],
  },
  {
    title: 'Health and Seeing the Doctor',
    subtitle: 'Day 14 · Nói về sức khỏe, đi bệnh viện, khám bệnh',
    skill: 'speaking',
    minutes: 25,
    sentence: ['What have you got for a headache?', 'Bạn có thuốc gì chữa đau đầu không?'],
    terms: [
      ['headache', '/ˈhed.eɪk/', 'Đau đầu.'],
      ['sunburn', '/ˈsʌn.bɝːn/', 'Cháy nắng.'],
      ['tablet', '/ˈtæb.lət/', 'Viên thuốc.'],
      ['should / ought to', '', 'Nên (lời khuyên): You should eat fresh fruit and vegetables.'],
    ],
    quiz: [
      ['"I\'m sorry to hear that." You say it when ___.', ['someone tells you bad news', 'you are late', 'you want to buy medicine'], 0, 'Đây là lời chia sẻ khi nghe tin không vui.'],
      ['How many tablets ___ I take?', ['are', 'should', 'did'], 1, '"How many tablets should I take?" hỏi liều dùng nên uống.'],
    ],
  },
  {
    title: 'Grammar Review Practice',
    subtitle: 'Day 15 · Giải bài tập ôn tập ngữ pháp tiếng Anh',
    skill: 'grammar',
    minutes: 30,
    sentence: ['I will be glad if he comes with us.', 'Tôi sẽ rất vui nếu anh ấy đi cùng chúng tôi.'],
    terms: [
      ['as soon as', '/əz suːn əz/', 'Ngay khi: mệnh đề thời gian dùng hiện tại đơn cho tương lai.'],
      ['since last year', '', 'Dấu hiệu của Hiện tại hoàn thành (I … to the same barber since last year).'],
      ['at present', '', 'Hiện tại, bây giờ (Her brother … in Canada at present).'],
      ['always', '/ˈɔːl.weɪz/', 'Luôn luôn: dấu hiệu của Hiện tại đơn (He always … for a walk in the evening).'],
    ],
    quiz: [
      ['I will be glad if he ___ with us.', ['comes', 'will come', 'came'], 0, 'Mệnh đề If loại 1 dùng hiện tại đơn: "comes".'],
      ['He always ___ for a walk in the evening.', ['go', 'goes', 'is going'], 1, '"Always" đi với Hiện tại đơn, chủ ngữ he nên "goes".'],
    ],
  },
  {
    title: 'Relative Clauses',
    subtitle: 'Day 16 · Mệnh đề quan hệ',
    skill: 'grammar',
    minutes: 25,
    sentence: ["The hotel where we stayed wasn't very clean.", 'Khách sạn nơi chúng tôi ở không sạch lắm.'],
    terms: [
      ['who / whom', '', 'Thay cho người (The man who is working so hard is my boss).'],
      ['which / that', '', 'Thay cho vật (the dress which my friend gave me).'],
      ['whose', '/huːz/', 'Chỉ sở hữu (Mr. Roberts, whose son received a scholarship…).'],
      ['where / when / why', '', 'Trạng từ quan hệ: nơi chốn, thời gian, lý do.'],
    ],
    quiz: [
      ['I really like the dress ___ my friend gave me.', ['who', 'which', 'whose'], 1, '"Dress" là vật nên dùng "which".'],
      ["The hotel ___ we stayed wasn't very clean.", ['where', 'when', 'why'], 0, '"Where" thay cho nơi chốn (the hotel).'],
    ],
  },
  {
    title: 'Reduced Relative Clauses',
    subtitle: 'Phụ đạo 3 · Rút gọn mệnh đề quan hệ',
    skill: 'grammar',
    minutes: 20,
    sentence: ['I need a machine imported from Japan.', 'Tôi cần một chiếc máy nhập khẩu từ Nhật.'],
    terms: [
      ['who/which/that làm chủ ngữ', '', 'Điều kiện để rút gọn: đại từ quan hệ phải là chủ ngữ của mệnh đề.'],
      ['V-ing', '', 'Rút gọn mệnh đề chủ động: The woman who is living next to my house → living next to my house.'],
      ['V3 / V-ed', '', 'Rút gọn mệnh đề bị động: a machine which is imported → imported.'],
    ],
    quiz: [
      ['Which relative clause can be reduced?', ['The man whom I met yesterday', 'The man who met me yesterday', 'The machine which you mentioned'], 1, 'Chỉ rút gọn được khi who/which/that là chủ ngữ: "who met me yesterday".'],
      ['Reduce: "a machine which is imported from Japan"', ['a machine importing from Japan', 'a machine import from Japan', 'a machine imported from Japan'], 2, 'Bị động: bỏ which + be, giữ V3 → imported.'],
    ],
  },
  {
    title: 'Clothes and Fashion',
    subtitle: 'Day 17 · Nói về quần áo và thời trang',
    skill: 'speaking',
    minutes: 25,
    sentence: ["I'm looking for a dress to wear to my friend's wedding.", 'Tôi đang tìm một chiếc váy để mặc đi đám cưới bạn.'],
    terms: [
      ['wear', '/wer/', 'Mặc, đội, đeo.'],
      ['dress', '/dres/', 'Váy đầm.'],
      ['wedding', '/ˈwed.ɪŋ/', 'Đám cưới.'],
      ['invitation', '/ˌɪn.vəˈteɪ.ʃən/', 'Lời mời, thiệp mời.'],
    ],
    quiz: [
      ['Which outfit is formal?', ['a suit and tie', 'shorts and flip-flops', 'a T-shirt'], 0, 'Vest và cà vạt là trang phục trang trọng.'],
      ['"Can I try this on?" means you want to ___.', ['pay', 'wear it to see if it fits', 'return it'], 1, '"Try on" là mặc thử xem có vừa không.'],
    ],
  },
  {
    title: 'Renting a House, Booking a Room',
    subtitle: 'Day 18 · Thuê nhà, đặt phòng cho kỳ nghỉ',
    skill: 'speaking',
    minutes: 25,
    sentence: ['My landlord doubled the rent.', 'Chủ nhà đã tăng gấp đôi tiền thuê.'],
    terms: [
      ['deposit', '/dɪˈpɑː.zɪt/', 'Tiền đặt cọc (He told me to pay 2 million VND as a deposit).'],
      ['landlord', '/ˈlænd.lɔːrd/', 'Chủ nhà.'],
      ['tenant', '/ˈten.ənt/', 'Người thuê nhà.'],
      ['lease', '/liːs/', 'Hợp đồng thuê (the lease expires next month).'],
    ],
    quiz: [
      ['The money you pay at the start to reserve a place is the ___.', ['rent', 'deposit', 'tip'], 1, '"Deposit" là tiền đặt cọc.'],
      ['A person who rents a house is a ___.', ['landlord', 'neighbour', 'tenant'], 2, '"Tenant" là người thuê nhà; "landlord" là chủ nhà.'],
    ],
  },
  {
    title: 'Comparison',
    subtitle: 'Day 19 · Câu so sánh',
    skill: 'grammar',
    minutes: 25,
    sentence: ['He speaks English much more rapidly than he does Spanish.', 'Anh ấy nói tiếng Anh nhanh hơn nhiều so với tiếng Tây Ban Nha.'],
    terms: [
      ['far / much + comparative', '', 'Nhấn mạnh mức độ hơn (S + V + far/much + more + adv + than).'],
      ['hot → hotter → hottest', '', 'Gấp đôi phụ âm cuối với tính từ ngắn (also big → bigger).'],
      ['pretty → prettier → prettiest', '', 'Phụ âm + y: đổi y thành i.'],
      ['expensive', '/ɪkˈspen.sɪv/', 'Đắt (tính từ dài: more expensive).'],
    ],
    quiz: [
      ['hot → ___ → hottest', ['hoter', 'hotter', 'more hot'], 1, 'Tính từ ngắn một âm tiết tận cùng nguyên âm + phụ âm: gấp đôi phụ âm → hotter.'],
      ['He speaks English ___ more rapidly than he does Spanish.', ['much', 'very', 'so'], 0, '"Much more … than" nhấn mạnh sự khác biệt.'],
    ],
  },
  {
    title: 'Travel Problems and Accidents',
    subtitle: 'Day 20 · Mô tả sự cố và tai nạn khi đi du lịch',
    skill: 'speaking',
    minutes: 25,
    sentence: ["Excuse me, my luggage hasn't arrived. What should I do?", 'Xin lỗi, hành lý của tôi chưa đến. Tôi nên làm gì?'],
    terms: [
      ['luggage', '/ˈlʌɡ.ɪdʒ/', 'Hành lý.'],
      ['compensation', '/ˌkɑːm.penˈseɪ.ʃən/', 'Tiền bồi thường (Is there any compensation for delayed luggage?).'],
      ['refund', '/ˈriː.fʌnd/', 'Sự hoàn tiền (Is it possible to get a refund?).'],
      ['lost luggage form', '', 'Mẫu khai báo hành lý thất lạc.'],
    ],
    quiz: [
      ['"Is it possible to get a refund?" asks about ___.', ['getting money back', 'booking a room', 'finding a bag'], 0, '"Refund" là hoàn lại tiền.'],
      ['"My luggage hasn\'t arrived" means ___.', ['the bag is heavy', 'the bag has not come', 'the bag is new'], 1, '"Hasn\'t arrived" là chưa đến nơi.'],
    ],
  },
  {
    title: 'Prepositions',
    subtitle: 'Phụ đạo 4 · Giới từ in / on / at',
    skill: 'grammar',
    minutes: 20,
    sentence: ['I work at a bank.', 'Tôi làm việc ở một ngân hàng.'],
    terms: [
      ['in', '/ɪn/', 'Dùng với tháng, mùa, năm và các buổi (in May, in the summer, in 2000, in the morning).'],
      ['on', '/ɑːn/', 'Dùng với bề mặt và ngày cụ thể (on the floor).'],
      ['at', '/æt/', 'Dùng với giờ và điểm xác định (at noon, at night, at the entrance).'],
    ],
    quiz: [
      ["She's waiting ___ the entrance.", ['on', 'at', 'in'], 1, '"At" chỉ vị trí tại một điểm: at the entrance.'],
      ['___ the morning', ['On', 'At', 'In'], 2, 'Các buổi trong ngày (morning, afternoon, evening) dùng "in".'],
    ],
  },
  // ---- Chặng 4
  {
    title: 'Meeting Partners at Work',
    subtitle: 'Day 21 · Gặp đối tác và giới thiệu địa điểm tham quan',
    skill: 'speaking',
    minutes: 25,
    sentence: ["That's the castle I was telling you about earlier.", 'Đó là lâu đài mà tôi đã kể với bạn lúc nãy.'],
    terms: [
      ['recommend', '/ˌrek.əˈmend/', 'Giới thiệu, đề xuất.'],
      ['brochure', '/ˈbrəʊ.ʃər/', 'Tờ rơi, cuốn giới thiệu nhỏ.'],
      ['beach', '/biːtʃ/', 'Bãi biển.'],
      ['castle', '/ˈkæs.əl/', 'Lâu đài.'],
    ],
    quiz: [
      ['"How long have you lived here?" asks about ___.', ['how long someone has lived in a place', 'where someone works', 'what someone eats'], 0, 'Câu hỏi về khoảng thời gian sống ở một nơi.'],
      ['It was ___ by King Heinrich the Second. (build)', ['builded', 'built', 'building'], 1, 'Bị động quá khứ: was + V3 (built).'],
    ],
  },
  {
    title: 'Careers and Jobs',
    subtitle: 'Day 22 · Nói về nghề nghiệp, kỹ năng và sở thích nghề',
    skill: 'speaking',
    minutes: 25,
    sentence: ["I'm a recent graduate of economics at the local university.", 'Tôi là sinh viên mới tốt nghiệp ngành kinh tế ở trường đại học địa phương.'],
    terms: [
      ['career', '/kəˈrɪər/', 'Sự nghiệp.'],
      ['successful', '/səkˈses.fəl/', 'Thành công.'],
      ['internship', '/ˈɪn.tɝːn.ʃɪp/', 'Kỳ thực tập (Last month, I had an internship at a local start-up).'],
      ['recent graduate', '', 'Người mới tốt nghiệp.'],
    ],
    quiz: [
      ['"Internship" is ___.', ['a short period of work experience', 'a long holiday', 'a kind of job interview'], 0, '"Internship" là thời gian thực tập lấy kinh nghiệm.'],
      ['"I\'m still out of a job" means ___.', ['I have work', 'I do not have a job', 'I like my job'], 1, '"Out of a job" là đang thất nghiệp.'],
    ],
  },
  {
    title: 'Networking at a Trade Fair',
    subtitle: 'Day 23 · Giao lưu, kết nối tại hội chợ thương mại',
    skill: 'speaking',
    minutes: 25,
    sentence: ['Are you here for the electronics show?', 'Bạn đến đây dự triển lãm điện tử phải không?'],
    terms: [
      ['contact', '/ˈkɒn.tækt/', 'Liên hệ; người quen biết trong công việc.'],
      ['experience', '/ɪkˈspɪə.ri.əns/', 'Kinh nghiệm.'],
      ['name tag', '', 'Thẻ tên đeo trước ngực (I noticed that your name tag says you work for…).'],
      ['trade fair', '', 'Hội chợ thương mại.'],
    ],
    quiz: [
      ['Which is a good opener at a trade fair?', ['This looks very interesting. What is it exactly?', 'Give me your card.', 'Why are you here?'], 0, 'Bắt chuyện bằng câu hỏi thân thiện về thứ đang xem, như gợi ý trong sách.'],
      ['"I noticed that your name tag says you work for Jansch Networks." The speaker is ___.', ['refusing to talk', 'starting a conversation', 'saying goodbye'], 1, 'Đó là một cách mở đầu cuộc trò chuyện.'],
    ],
  },
  {
    title: 'Job Interviews and Immigration',
    subtitle: 'Day 24 · Phỏng vấn xin việc, nhập cảnh và xuất cảnh (giáo trình chỉ nêu tên buổi này)',
    skill: 'speaking',
    minutes: 30,
    sentence: ['Tell me about yourself and why you want this job.', 'Hãy giới thiệu về bản thân và lý do bạn muốn công việc này.'],
    terms: [
      ['strength', '/streŋkθ/', 'Điểm mạnh.'],
      ['experience', '/ɪkˈspɪə.ri.əns/', 'Kinh nghiệm.'],
      ['purpose of your visit', '', 'Mục đích chuyến đi của bạn (câu hỏi ở cửa nhập cảnh).'],
      ['How long are you staying?', '', 'Bạn ở lại bao lâu? (câu hỏi ở cửa nhập cảnh)'],
    ],
    quiz: [
      ['At immigration: "What is the purpose of your visit?"', ['Business and a few days of sightseeing.', 'Yes, thank you.', 'Twenty dollars.'], 0, 'Câu hỏi về mục đích nên trả lời mục đích: công tác, du lịch…'],
      ['A good answer to "Tell me about yourself" begins with ___.', ['your salary demand', 'a short summary of your background', 'a complaint about your last job'], 1, 'Nên mở đầu bằng tóm tắt ngắn gọn về nền tảng và kinh nghiệm.'],
    ],
  },
];

const a2 = build('gt-a2', 'A2', 100, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3], A2_SPECS);
const b2 = build('gt-b2', 'B2', 200, [1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4], B2_SPECS);

export const BOOK_LESSONS: Partial<Lesson>[] = [...a2.lessons, ...b2.lessons];
export const BOOK_LESSON_CONTENT: Record<string, LessonContent> = { ...a2.content, ...b2.content };
/** The lesson id of the n-th session of each book, for the learning paths that point at them. */
export const BOOK_LESSON_COUNT = { a2: A2_SPECS.length, b2: B2_SPECS.length };
