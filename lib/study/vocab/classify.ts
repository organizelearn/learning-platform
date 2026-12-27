import { lookupBuiltInWord, lookupExamWord } from "../packs";
import { pluralBases } from "./extract";
import { wordnetTopicOf, type WordnetTopics } from "./wordnet";

/**
 * Phân loại từ vào 21+ nhóm chủ đề (offline + định nghĩa tiếng Anh nếu có).
 * Ưu tiên nhóm người dùng đã dùng; không khớp thì gợi ý tên chủ đề mẫu hoặc chủ đề thi TOEIC/IELTS.
 */
export interface Category {
  id: string;
  name: string;
  nameEn: string;
  emoji: string;
  aliases: string[];
  en: string[];
  vi: string[];
}

const w = (s: string): string[] => s.trim().split(/\s+/);
const v = (s: string): string[] => s.split(",").map((x) => x.trim()).filter(Boolean);

export const CATEGORIES: readonly Category[] = [
  {
    id: "animals",
    name: "Động vật",
    nameEn: "Animals",
    emoji: "🐾",
    aliases: ["dong vat", "con vat", "animal", "animals", "thu cung", "pet"],
    en: w(`animal mammal bird fish insect reptile amphibian species pet beast creature breed fur feather wing tail paw hoof
      claw beak prey predator livestock cattle poultry herd flock zoo horse dog cat cow pig sheep goat chicken duck lion tiger
      bear wolf fox deer rabbit mouse rat snake frog whale dolphin shark monkey ape elephant giraffe zebra camel bee ant spider
      butterfly eagle owl parrot penguin turtle crocodile squirrel kangaroo panda genus equine canine feline`),
    vi: v("con, loài, động vật, chim, thú, côn trùng, gia súc, gia cầm, bò sát, thú cưng, lông vũ"),
  },
  {
    id: "food",
    name: "Thức ăn & đồ uống",
    nameEn: "Food & Drink",
    emoji: "🍽️",
    aliases: ["an uong", "do an", "thuc an", "mon an", "am thuc", "food", "drink", "drinks", "cooking", "nau an"],
    en: w(`food dish meal cook cooking edible drink beverage flavor flavour taste sweet sour salty spicy bake baked fried
      boiled roast recipe ingredient sauce soup bread rice noodle meat beef pork cheese butter sugar salt pepper flour dessert
      cake candy chocolate breakfast lunch dinner restaurant cuisine snack juice coffee tea milk wine beer alcoholic dough
      pastry sandwich pizza egg cereal`),
    vi: v(`món, đồ ăn, thức ăn, đồ uống, thức uống, nước uống, bánh, cơm, phở, bún, mì, thịt, canh, súp, kẹo, nấu, nướng, chiên,
      rán, luộc, gia vị, nước sốt, bữa, trà, cà phê, sữa, rượu, bia, nước ép, ẩm thực`),
  },
  {
    id: "fruits",
    name: "Trái cây & rau củ",
    nameEn: "Fruits & Vegetables",
    emoji: "🍎",
    aliases: ["trai cay", "hoa qua", "rau cu", "rau qua", "fruit", "fruits", "vegetable", "vegetables"],
    en: w(`fruit vegetable berry seed peel juicy ripe citrus apple banana orange grape mango lemon melon pear peach cherry
      strawberry pineapple tomato potato carrot onion garlic cabbage lettuce cucumber pumpkin bean pea corn mushroom herb
      tuber legume`),
    vi: v("quả, trái, trái cây, hoa quả, rau, củ, hạt, đậu, nấm"),
  },
  {
    id: "family",
    name: "Gia đình",
    nameEn: "Family",
    emoji: "👨‍👩‍👧‍👦",
    aliases: ["gia dinh", "ho hang", "family", "relatives"],
    en: w(`family relative parent mother father child son daughter brother sister sibling husband wife spouse marriage
      married wedding grandparent grandmother grandfather grandchild uncle aunt cousin nephew niece baby infant ancestor
      descendant household kin divorce adopt twin orphan`),
    vi: v(`gia đình, bố, cha, mẹ, ông, bà, anh trai, chị gái, em trai, em gái, con trai, con gái, vợ, chồng, cô, dì, chú,
      bác, cháu, họ hàng, anh chị em, cưới, hôn nhân, em bé`),
  },
  {
    id: "jobs",
    name: "Nghề nghiệp",
    nameEn: "Jobs",
    emoji: "👷",
    aliases: ["nghe nghiep", "viec lam", "job", "jobs", "occupation", "occupations", "career"],
    en: w(`job occupation profession professional worker employ career trade skilled practitioner specialist doctor nurse
      teacher engineer lawyer farmer driver chef pilot police soldier firefighter mechanic plumber electrician carpenter
      journalist accountant architect dentist artist actor singer waiter cashier clerk`),
    vi: v(`nghề, nghề nghiệp, thợ, người làm, bác sĩ, y tá, giáo viên, kỹ sư, luật sư, nông dân, tài xế, đầu bếp, phi công,
      cảnh sát, lính, công nhân, kiến trúc sư, nhà báo, kế toán, bồi bàn, người phục vụ`),
  },
  {
    id: "body",
    name: "Cơ thể người",
    nameEn: "Human Body",
    emoji: "🫀",
    aliases: ["co the", "bo phan co the", "body", "human body"],
    en: w(`body organ limb head face eye ear nose mouth lip tooth teeth tongue neck shoulder arm elbow wrist hand finger thumb
      nail chest stomach belly hip leg knee ankle foot feet toe skin hair bone skeleton muscle heart lung liver kidney brain
      joint anatomy anatomical torso spine skull vein jaw cheek chin forehead eyebrow`),
    vi: v(`cơ thể, đầu, khuôn mặt, mặt, mắt, tai, mũi, miệng, môi, răng, lưỡi, cổ, vai, cánh tay, bàn tay, tay, ngón, móng,
      ngực, lưng, bụng, hông, chân, đầu gối, làn da, tóc, xương, cơ bắp, máu, tim, phổi, gan, thận, não, cằm, má, trán, lông mày`),
  },
  {
    id: "house",
    name: "Nhà cửa & đồ dùng",
    nameEn: "House & Home",
    emoji: "🏠",
    aliases: ["nha cua", "do dung", "gia dung", "noi that", "house", "home", "household"],
    en: w(`house home room furniture kitchen bedroom bathroom door window wall floor ceiling roof stairs table chair bed sofa
      couch shelf cupboard cabinet drawer lamp mirror curtain carpet rug pillow blanket towel sink toilet shower bathtub oven
      stove fridge refrigerator microwave appliance utensil plate bowl cup spoon fork knife pot pan broom garage garden yard
      balcony domestic residence apartment`),
    vi: v(`nhà, căn nhà, phòng, cửa, cửa sổ, tường, sàn, trần nhà, mái, cầu thang, bàn, ghế, giường, tủ, kệ, đèn, gương, rèm,
      thảm, gối, chăn, khăn, bồn, nhà vệ sinh, bếp, lò, tủ lạnh, đồ dùng, đồ đạc, nội thất, bát, đĩa, cốc, chén, thìa, muỗng,
      nĩa, dao, nồi, chảo, chổi, vườn, sân`),
  },
  {
    id: "school",
    name: "Trường học",
    nameEn: "School & Education",
    emoji: "🎓",
    aliases: ["truong hoc", "hoc tap", "giao duc", "school", "education", "study"],
    en: w(`school student pupil teacher class classroom lesson course study learn learning education educational academic
      university college exam examination test homework assignment grade subject lecture textbook notebook pencil pen eraser
      ruler chalk blackboard library semester degree diploma curriculum tuition scholarship campus essay quiz graduate
      kindergarten`),
    vi: v(`trường, trường học, học, học sinh, sinh viên, lớp, bài học, bài tập, môn, kỳ thi, thi, sách giáo khoa, vở, bút,
      thước, tẩy, phấn, bảng, thư viện, đại học, bằng cấp, học bổng, giáo dục, khóa học, bài giảng`),
  },
  {
    id: "transport",
    name: "Phương tiện & du lịch",
    nameEn: "Transport & Travel",
    emoji: "✈️",
    aliases: ["phuong tien", "giao thong", "du lich", "transport", "travel", "traffic"],
    en: w(`vehicle transport transportation travel journey trip tour tourist passenger car bus train plane aircraft airplane
      airport flight ship boat ferry bicycle bike motorcycle truck taxi subway railway station road street highway traffic
      wheel engine fuel ticket luggage baggage suitcase passport visa hotel destination map route voyage sail cruise port
      harbor vacation holiday abroad sightseeing`),
    vi: v(`xe, tàu, máy bay, thuyền, con đường, đường phố, ga, sân bay, bến, vé, hành lý, hộ chiếu, du lịch, chuyến, hành khách,
      giao thông, lái, khách sạn, xe đạp, xe buýt, phương tiện, chuyến bay, kỳ nghỉ`),
  },
  {
    id: "nature",
    name: "Thời tiết & thiên nhiên",
    nameEn: "Nature & Weather",
    emoji: "🌿",
    aliases: ["thien nhien", "thoi tiet", "moi truong", "nature", "weather", "environment"],
    en: w(`weather climate rain snow wind storm cloud sun sunny sky temperature season summer autumn winter fog thunder
      lightning rainbow nature natural environment mountain hill river lake sea ocean beach forest jungle desert island
      valley tree flower grass leaf rock stone soil earth planet volcano earthquake flood drought pollution landscape wildlife
      waterfall cave coast`),
    vi: v(`thời tiết, mưa, tuyết, gió, bão, mây, mặt trời, trời, nắng, nhiệt độ, mùa, sương, sấm, sét, cầu vồng, thiên nhiên,
      môi trường, núi, đồi, sông, hồ, biển, đại dương, bãi biển, rừng, sa mạc, đảo, thung lũng, cây, hoa, cỏ, lá, đá, đất,
      hành tinh, núi lửa, động đất, lũ, hạn hán, ô nhiễm`),
  },
  {
    id: "sports",
    name: "Thể thao",
    nameEn: "Sports",
    emoji: "⚽",
    aliases: ["the thao", "sport", "sports", "fitness"],
    en: w(`sport game player team match competition compete tournament championship champion score goal ball football soccer
      basketball tennis volleyball baseball golf swim swimming race racing athlete athletic coach referee stadium gym exercise
      fitness workout training medal olympic league racket boxing wrestling cycling ski skiing skate yoga marathon`),
    vi: v(`thể thao, bóng, bóng đá, đội, cầu thủ, vận động viên, trận, thi đấu, giải đấu, huấn luyện, sân vận động, bơi, chạy,
      đua, thể dục, huy chương, vô địch, trọng tài, quần vợt, cầu lông, võ`),
  },
  {
    id: "clothes",
    name: "Quần áo & phụ kiện",
    nameEn: "Clothes & Fashion",
    emoji: "👕",
    aliases: ["quan ao", "thoi trang", "phu kien", "trang phuc", "clothes", "clothing", "fashion"],
    en: w(`clothes clothing garment wear worn dress shirt trousers pants jeans skirt coat jacket sweater hat cap scarf glove
      sock shoe boot sandal belt tie suit uniform pocket collar sleeve button zipper fabric cloth cotton wool silk leather
      jewelry jewellery necklace ring earring bracelet handbag wallet sunglasses umbrella accessory fashion outfit costume
      underwear pajamas`),
    vi: v(`áo, quần, váy, đầm, mũ, nón, khăn quàng, găng tay, tất, vớ, giày, dép, ủng, thắt lưng, cà vạt, đồng phục, túi, ví,
      kính, trang sức, vòng, nhẫn, khuyên tai, thời trang, quần áo, vải, len, lụa, cúc, túi xách, trang phục`),
  },
  {
    id: "office",
    name: "Công việc & văn phòng",
    nameEn: "Work & Office",
    emoji: "💼",
    aliases: ["van phong", "cong so", "cong viec", "noi lam viec", "office", "work", "workplace"],
    en: w(`office work workplace meeting deadline colleague coworker boss manager staff employee report schedule appointment
      agenda project task presentation email memo document file folder printer photocopier copier stapler desk paperwork
      department supervisor promotion salary resign hire interview overtime shift conference calendar submit approve
      signature administrative clerical corporate cubicle secretary receptionist intern internship workload`),
    vi: v(`văn phòng, công việc, cuộc họp, họp, hạn chót, thời hạn, đồng nghiệp, sếp, quản lý, nhân viên, báo cáo, lịch làm việc,
      cuộc hẹn, dự án, nhiệm vụ, thuyết trình, tài liệu, hồ sơ, máy in, bàn làm việc, phòng ban, thăng chức, lương, tuyển dụng,
      phỏng vấn, tăng ca, ca làm, hội nghị, chữ ký, thư ký, thực tập`),
  },
  {
    id: "business",
    name: "Kinh doanh & tài chính",
    nameEn: "Business & Finance",
    emoji: "💰",
    aliases: ["kinh doanh", "tai chinh", "kinh te", "thuong mai", "ngan hang", "business", "finance", "economy", "banking"],
    en: w(`business company firm corporation enterprise commerce commercial trade market marketing sale sell seller buyer
      customer client consumer supplier product service price cost profit loss revenue income expense budget finance financial
      money cash bank banking account accounting invest investment investor stock share shareholder capital loan debt credit
      interest tax invoice bill payment contract deal agreement negotiate negotiation partner partnership merger economy
      economic currency dollar export import retail wholesale brand advertise advertising entrepreneur startup goods purchase
      transaction fee wage insurance`),
    vi: v(`kinh doanh, công ty, doanh nghiệp, thương mại, thị trường, khách hàng, nhà cung cấp, cung cấp, sản phẩm, dịch vụ, giá,
      chi phí, lợi nhuận, doanh thu, thu nhập, ngân sách, tài chính, tiền, ngân hàng, tài khoản, kế toán, đầu tư, cổ phiếu,
      cổ đông, vốn, khoản vay, nợ, tín dụng, lãi, thuế, hóa đơn, thanh toán, hợp đồng, thỏa thuận, đàm phán, thương lượng,
      đối tác, kinh tế, tiền tệ, xuất khẩu, nhập khẩu, bán lẻ, bán buôn, thương hiệu, quảng cáo, doanh nhân, hàng hóa,
      giao dịch, phí, bảo hiểm`),
  },
  {
    id: "technology",
    name: "Công nghệ & máy tính",
    nameEn: "Technology",
    emoji: "💻",
    aliases: ["cong nghe", "may tinh", "tin hoc", "technology", "tech", "computer", "computers"],
    en: w(`technology technological computer computing software hardware program programming code coding data database
      internet online website web network digital electronic electronics device gadget machine laptop tablet smartphone phone
      mobile keyboard screen monitor printer camera battery charger cable wireless wifi app application download upload server
      algorithm robot artificial intelligence cyber password browser interface chip processor memory storage hacker calculator`),
    vi: v(`công nghệ, máy tính, phần mềm, phần cứng, chương trình, lập trình, dữ liệu, mạng, trang web, kỹ thuật số, điện tử,
      thiết bị, máy, điện thoại, bàn phím, màn hình, pin, sạc, cáp, không dây, ứng dụng, tải xuống, tải lên, máy chủ,
      thuật toán, người máy, trí tuệ nhân tạo, mật khẩu, trình duyệt, máy ảnh, xách tay`),
  },
  {
    id: "health",
    name: "Sức khỏe & y tế",
    nameEn: "Health",
    emoji: "🏥",
    aliases: ["suc khoe", "y te", "benh", "health", "medical", "medicine"],
    en: w(`health healthy medical medicine medication drug disease illness ill sick sickness symptom pain ache fever cough flu
      infection virus bacteria injury wound hurt treatment treat cure therapy patient hospital clinic pharmacy prescription
      pill vaccine surgery surgeon diagnosis diet nutrition vitamin allergy cancer diabetes headache recover recovery mental
      stress emergency ambulance injection bandage`),
    vi: v(`sức khỏe, y tế, thuốc, bệnh, ốm, đau, sốt, ho, cảm, cúm, nhiễm, chấn thương, vết thương, điều trị, chữa, liệu pháp,
      bệnh nhân, bệnh viện, phòng khám, nhà thuốc, đơn thuốc, viên thuốc, vắc xin, phẫu thuật, chẩn đoán, chế độ ăn,
      dinh dưỡng, dị ứng, ung thư, tiểu đường, hồi phục, tâm lý, căng thẳng, cấp cứu, xe cứu thương, tiêm`),
  },
  {
    id: "emotions",
    name: "Cảm xúc & tính cách",
    nameEn: "Feelings & Personality",
    emoji: "😊",
    aliases: ["cam xuc", "tinh cach", "tam trang", "feelings", "emotions", "personality"],
    en: w(`feeling emotion emotional mood happy happiness sad sadness angry anger fear afraid scared worry worried anxious
      anxiety nervous excited excitement surprise surprised love hate jealous jealousy proud pride shame ashamed embarrassed
      lonely bored calm joy delight grief regret hope disappointed frustrated confident shy brave kind friendly honest polite
      rude generous selfish lazy character personality attitude behavior behaviour temper cheerful curious ambitious stubborn
      sympathy`),
    vi: v(`cảm xúc, cảm giác, cảm thấy, tâm trạng, vui, hạnh phúc, buồn, giận, tức giận, sợ, lo lắng, hồi hộp, phấn khích,
      ngạc nhiên, yêu, ghét, ghen, tự hào, xấu hổ, ngượng, cô đơn, chán, bình tĩnh, niềm vui, đau buồn, hối hận, hy vọng,
      thất vọng, tự tin, nhút nhát, dũng cảm, tốt bụng, thân thiện, trung thực, lịch sự, thô lỗ, hào phóng, ích kỷ, lười,
      tính cách, thái độ, hành vi, tò mò, tham vọng, bướng bỉnh, cảm thông, kiên nhẫn`),
  },
  {
    id: "shopping",
    name: "Mua sắm",
    nameEn: "Shopping",
    emoji: "🛍️",
    aliases: ["mua sam", "shopping", "shop"],
    en: w(`shop shopping store supermarket mall buy purchase discount cheap expensive receipt refund cashier bargain checkout
      cart basket order delivery deliver coupon voucher size item retail counter shopper boutique`),
    vi: v(`mua sắm, cửa hàng, siêu thị, chợ, trung tâm thương mại, giảm giá, rẻ, đắt, biên lai, hoàn tiền, thu ngân, mặc cả,
      giỏ hàng, đặt hàng, giao hàng, phiếu giảm giá, khuyến mãi, mua, bán`),
  },
  {
    id: "arts",
    name: "Nghệ thuật & giải trí",
    nameEn: "Arts & Entertainment",
    emoji: "🎨",
    aliases: ["nghe thuat", "giai tri", "am nhac", "phim anh", "van hoa", "arts", "art", "music", "movies", "entertainment"],
    en: w(`art artist artistic music musical musician song sing singer dance dancer dancing painting paint painter drawing draw
      sculpture film movie cinema theater theatre actor actress performance perform concert instrument guitar piano violin
      drum band orchestra novel poem poetry poet literature story author writer photography photograph photo entertainment
      entertain festival museum gallery culture cultural comedy drama hobby celebrity television radio media`),
    vi: v(`nghệ thuật, nghệ sĩ, âm nhạc, nhạc, bài hát, hát, ca sĩ, nhảy, múa, vẽ, tranh, hội họa, điêu khắc, phim, điện ảnh,
      rạp, kịch, diễn viên, biểu diễn, buổi hòa nhạc, nhạc cụ, đàn, trống, ban nhạc, dàn nhạc, tiểu thuyết, thơ, nhà thơ,
      văn học, truyện, tác giả, nhiếp ảnh, giải trí, lễ hội, bảo tàng, triển lãm, văn hóa, hài, sở thích, truyền hình`),
  },
  {
    id: "science",
    name: "Khoa học",
    nameEn: "Science",
    emoji: "🔬",
    aliases: ["khoa hoc", "science", "sciences"],
    en: w(`science scientific scientist research experiment laboratory lab theory hypothesis physics chemistry biology
      chemical element atom molecule cell gene genetic dna energy force gravity matter mass magnet magnetic space universe
      galaxy star astronomy telescope microscope evolution organism oxygen carbon hydrogen acid formula equation measure
      measurement analysis mathematics math calculate geology ecology particle radiation nuclear solar`),
    vi: v(`khoa học, nhà khoa học, nghiên cứu, thí nghiệm, phòng thí nghiệm, lý thuyết, giả thuyết, vật lý, hóa học, sinh học,
      hóa chất, nguyên tố, nguyên tử, phân tử, tế bào, gen, di truyền, năng lượng, lực, trọng lực, vật chất, khối lượng,
      nam châm, vũ trụ, thiên hà, ngôi sao, thiên văn, kính thiên văn, kính hiển vi, tiến hóa, sinh vật, axit, công thức,
      phương trình, phân tích, toán học, tính toán, địa chất, sinh thái, phóng xạ, hạt nhân`),
  },
  {
    id: "law",
    name: "Pháp luật & xã hội",
    nameEn: "Law & Society",
    emoji: "⚖️",
    aliases: ["phap luat", "xa hoi", "chinh tri", "luat", "law", "society", "politics", "government"],
    en: w(`law legal illegal crime criminal court judge jury lawyer attorney police arrest prison jail trial justice rights
      government politics political politician election vote voter democracy president minister parliament congress citizen
      society social public policy regulation constitution nation national official authority protest war army military
      peace community poverty welfare immigrant immigration punish punishment steal theft thief murder witness evidence
      guilty innocent sue`),
    vi: v(`luật, pháp luật, pháp lý, hợp pháp, bất hợp pháp, tội, tội phạm, tòa án, thẩm phán, luật sư, cảnh sát, bắt giữ,
      nhà tù, xét xử, công lý, quyền, chính phủ, chính trị, chính trị gia, bầu cử, bỏ phiếu, dân chủ, tổng thống, bộ trưởng,
      quốc hội, công dân, xã hội, công cộng, chính sách, quy định, hiến pháp, quốc gia, chính quyền, biểu tình, chiến tranh,
      quân đội, hòa bình, cộng đồng, nghèo đói, phúc lợi, nhập cư, trừng phạt, ăn cắp, trộm, giết người, nhân chứng,
      bằng chứng, có tội, vô tội, kiện`),
  },
];

const CATEGORY_BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));
export const FALLBACK_GROUP = "Từ vựng khác";

export function normalizeName(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function normVi(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/o([áàảãạ])/g, (_, a: string) => "óòỏõọ"["áàảãạ".indexOf(a)] + "a")
    .replace(/o([éèẻẽẹ])/g, (_, e: string) => "óòỏõọ"["éèẻẽẹ".indexOf(e)] + "e")
    .replace(/u([ýỳỷỹỵ])/g, (_, y: string) => "úùủũụ"["ýỳỷỹỵ".indexOf(y)] + "y");
}

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const EN_INDEX = new Map<string, string[]>();
for (const c of CATEGORIES) {
  for (const k of c.en) {
    const list = EN_INDEX.get(k) ?? [];
    if (!list.includes(c.id)) list.push(c.id);
    EN_INDEX.set(k, list);
  }
}

const VI_PATTERNS = CATEGORIES.map((c) => ({
  id: c.id,
  re: new RegExp(
    `(?:^|[\\s,;:()/.!?–-])(${[...c.vi]
      .map(normVi)
      .sort((a, b) => b.length - a.length)
      .map(escapeRe)
      .join("|")})(?=$|[\\s,;:()/.!?–-])`,
    "gu",
  ),
}));

function enCategories(token: string): string[] {
  const t = token.toLowerCase();
  const direct = EN_INDEX.get(t);
  if (direct) return direct;
  for (const b of pluralBases(t)) {
    const hit = EN_INDEX.get(b);
    if (hit) return hit;
  }
  return [];
}

const tokens = (s: string): string[] => s.toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g) ?? [];

export interface ClassifyInput {
  word: string;
  meaningVi: string;
  example?: string;
  definitions?: readonly string[];
}

export interface CategoryGuess {
  id: string;
  score: number;
}

const MIN_SCORE = 2;

export function categorize(
  input: ClassifyInput,
  prefer: ReadonlySet<string> = new Set(),
  wordnet?: WordnetTopics,
): CategoryGuess | null {
  const score = new Map<string, number>();
  const add = (id: string, n: number): void => {
    score.set(id, (score.get(id) ?? 0) + n);
  };

  const word = input.word.trim();
  const builtin = lookupBuiltInWord(word)?.topicId;
  if (builtin && CATEGORY_BY_ID.has(builtin)) add(builtin, 10);
  const wn = wordnet ? wordnetTopicOf(wordnet, word) : null;
  if (wn && CATEGORY_BY_ID.has(wn.topic)) add(wn.topic, wn.exact ? 5 : 2);

  const wordTokens = tokens(word);
  const whole = wordTokens.length === 1 ? enCategories(wordTokens[0]) : (EN_INDEX.get(word.toLowerCase()) ?? []);
  whole.forEach((id) => add(id, 4));
  if (wordTokens.length > 1) for (const t of wordTokens) enCategories(t).forEach((id) => add(id, 1));

  const meaning = normVi(input.meaningVi);
  if (meaning) {
    for (const { id, re } of VI_PATTERNS) {
      let pts = 0;
      re.lastIndex = 0;
      for (const m of meaning.matchAll(re)) pts += 1 + m[1].split(" ").length;
      if (pts) add(id, Math.min(pts, 8));
    }
  }

  const countHits = (texts: readonly string[], each: number, cap: number): void => {
    const hits = new Map<string, Set<string>>();
    for (const text of texts) {
      for (const t of tokens(text)) {
        if (wordTokens.includes(t)) continue;
        for (const id of enCategories(t)) {
          const set = hits.get(id) ?? new Set<string>();
          set.add(t);
          hits.set(id, set);
        }
      }
    }
    hits.forEach((set, id) => add(id, Math.min(set.size * each, cap)));
  };
  if (input.definitions?.length) countHits(input.definitions, 1, 5);
  if (input.example) countHits([input.example], 0.5, 2);

  let best: CategoryGuess | null = null;
  for (const c of CATEGORIES) {
    let s = score.get(c.id) ?? 0;
    if (s >= MIN_SCORE && prefer.has(c.id)) s += 2;
    if (s >= MIN_SCORE && (!best || s > best.score)) best = { id: c.id, score: s };
  }
  return best;
}

export type SuggestReason = "csv" | "existing" | "mine" | "template" | "exam" | "fallback";

export interface GroupSuggestion {
  group: string;
  reason: SuggestReason;
  isNew: boolean;
  categoryId?: string;
}

export function reasonLabel(reason: SuggestReason, isNew: boolean): string {
  switch (reason) {
    case "csv":
      return "Theo cột nhóm trong danh sách";
    case "existing":
      return "Trùng nhóm từ bạn đã lưu trước đó";
    case "mine":
      return "Khớp với nhóm sẵn có của bạn";
    case "template":
      return isNew ? "Đề xuất tạo nhóm mẫu mới" : "Khớp chủ đề mẫu";
    case "exam":
      return "Theo chủ đề gói luyện thi TOEIC/IELTS";
    default:
      return "Chưa đoán rõ chủ đề — xếp nhóm dự phòng";
  }
}

/** Gợi ý nhóm (`Word.group`) cho một từ tiếng Anh dựa trên nhóm hiện có của user, 21 chủ đề mẫu, WordNet và gói thi. */
export function buildGroupClassifier(opts: {
  existingGroups: readonly string[];
  existingWords?: readonly { term: string; group?: string }[];
  fallback?: string;
  wordnet?: WordnetTopics;
}) {
  const fallback = opts.fallback?.trim() || FALLBACK_GROUP;
  const byNorm = new Map<string, string>();
  for (const g of opts.existingGroups) {
    const clean = g.trim();
    if (clean && !byNorm.has(normalizeName(clean))) byNorm.set(normalizeName(clean), clean);
  }
  const catToMine = new Map<string, string>();
  for (const [norm, original] of byNorm) {
    for (const c of CATEGORIES) {
      const keys = [...c.aliases, normalizeName(c.name), normalizeName(c.nameEn)];
      if (keys.some((k) => norm === k || ` ${norm} `.includes(` ${k} `))) {
        if (!catToMine.has(c.id)) catToMine.set(c.id, original);
      }
    }
  }
  const prefer = new Set(catToMine.keys());
  const wordGroup = new Map<string, string>();
  for (const w of opts.existingWords ?? []) {
    if (w.group?.trim()) wordGroup.set(w.term.trim().toLowerCase(), w.group.trim());
  }

  const resolve = (name: string): { group: string; isNew: boolean } => {
    const clean = name.trim();
    const hit = byNorm.get(normalizeName(clean));
    return hit ? { group: hit, isNew: false } : { group: clean, isNew: true };
  };

  const suggest = (input: ClassifyInput & { group?: string }): GroupSuggestion => {
    if (input.group?.trim()) {
      const r = resolve(input.group);
      return { ...r, reason: "csv" };
    }
    const prev = wordGroup.get(input.word.trim().toLowerCase());
    if (prev) return { group: prev, isNew: false, reason: "existing" };
    const guess = categorize(input, prefer, opts.wordnet);
    if (guess) {
      const mine = catToMine.get(guess.id);
      if (mine) return { group: mine, isNew: false, reason: "mine", categoryId: guess.id };
      const cat = CATEGORY_BY_ID.get(guess.id)!;
      const r = resolve(cat.name);
      return { ...r, reason: "template", categoryId: guess.id };
    }
    const exam = lookupExamWord(input.word)?.topics[0];
    if (exam) {
      const name = `${exam.exam.toUpperCase()} · ${exam.name}`;
      const r = resolve(name);
      return { ...r, reason: "exam" };
    }
    const r = resolve(fallback);
    return { ...r, reason: "fallback" };
  };

  const allOptions = (): { group: string; isNew: boolean }[] => {
    const seen = new Set<string>();
    const out: { group: string; isNew: boolean }[] = [];
    for (const g of byNorm.values()) {
      seen.add(normalizeName(g));
      out.push({ group: g, isNew: false });
    }
    for (const c of CATEGORIES) {
      const k = normalizeName(c.name);
      if (!seen.has(k)) {
        seen.add(k);
        out.push({ group: c.name, isNew: true });
      }
    }
    if (!seen.has(normalizeName(fallback))) out.push({ group: fallback, isNew: true });
    return out;
  };

  return { suggest, resolve, allOptions };
}
