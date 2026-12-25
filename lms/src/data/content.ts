export type Lang = 'vi' | 'en';

export interface KpiItem {
  value: string;
  label: string;
}

export interface BookSpotlightContent {
  badge: string;
  headline: string;
  subtitle: string;
  description: string;
  bullets: Array<{ title: string; detail: string }>;
  academicHighlight: {
    label: string;
    content: string;
    // TODO: Insert verified bilingual quote from Dr. VanWagoner here
    verifiedQuote?: string;
  };
  coverImage?: string;
  coverTagline: string;
}

export interface EcosystemPillar {
  index: string;
  title: string;
  description: string;
}

export interface PricingPackage {
  name: string;
  badge?: string;
  sessions: string;
  price: string;
  perSession: string;
  idealFor: string;
  highlights: string[];
  featured?: boolean;
}

export interface LandingContent {
  meta: {
    title: string;
    description: string;
  };
  nav: {
    brand: string;
    brandSub: string;
    links: Array<{ href: string; label: string }>;
    loginCta: string;
  };
  hero: {
    badge: string;
    headline: string;
    subheadline: string;
    primaryCta: string;
    primaryHref: string;
    secondaryCta: string;
    secondaryHref: string;
    kpis: KpiItem[];
  };
  proof: {
    badge: string;
    title: string;
    subtitle: string;
    viSchools?: Array<{ name: string; count: number; detail: string }>;
    viTracks?: Array<{ name: string; count: number; detail: string; accent: string }>;
    enHighlights?: Array<{ stat: string; title: string; body: string }>;
    enAlumniTitle?: string;
    enAlumni?: Array<{ name: string; score: string; achievement: string }>;
  };
  hallOfFame: {
    badge: string;
    title: string;
    subtitle: string;
    tabAll: string;
    tab1600: string;
    tab1590: string;
    searchPlaceholder: string;
    showAllLabel: string;
    collapseLabel: string;
    emptyState: string;
    verifiedBadge: string;
  };
  bookSpotlight: BookSpotlightContent;
  ecosystem: {
    badge: string;
    title: string;
    subtitle: string;
    pillars: EcosystemPillar[];
  };
  programs: {
    badge: string;
    title: string;
    subtitle: string;
    viClass?: {
      tag: string;
      name: string;
      schedule: string;
      format: string;
      teacher: string;
      points: string[];
      primaryCta: string;
      hotlineLabel: string;
      hotlineDisplay: string;
      hotlineHref: string;
    };
    enPricing?: {
      transparencyNote: string;
      packages: PricingPackage[];
      ctaLabel: string;
      founderAnchor: string;
    };
  };
  register: {
    badge: string;
    title: string;
    subtitle: string;
    directDiagnosticLabel: string;
    contactTitle: string;
    contactValue: string;
    contactHref: string;
    contactNote: string;
    submitLabel: string;
    successTitle: string;
    successBody: string;
    openDiagnosticCta: string;
    fields: {
      name: string;
      namePlaceholder: string;
      contact: string;
      contactPlaceholder: string;
      third: string;
      thirdPlaceholder: string;
      fourth: string;
      fourthPlaceholder: string;
      fifth?: string;
      fifthPlaceholder?: string;
      checkboxLabel?: string;
      checkboxError?: string;
    };
  };
  footer: {
    brand: string;
    tagline: string;
    lmsLinksTitle: string;
    lmsLinks: Array<{ href: string; label: string }>;
    contactTitle: string;
    contactDisplay: string;
    contactHref: string;
    copyright: string;
  };
}

export const LANDING_CONTENT: Record<Lang, LandingContent> = {
  vi: {
    meta: {
      title: 'SAT Thủ Khoa Đức An — 20 Điểm 1600 & 469+ Điểm 1500+ Digital SAT',
      description:
        'Lớp học Digital SAT trực tiếp cùng Thầy Nghiêm Đức An (Offline Hà Nội & Online). 20 học sinh đạt 1600 tuyệt đối, 469+ học sinh vượt mốc 1500+, giáo trình Unlock SAT 1600.',
    },
    nav: {
      brand: 'SAT THỦ KHOA ĐỨC AN',
      brandSub: 'Digital SAT Prep • Hà Nội & Online',
      links: [
        { href: '#proof', label: 'Thống kê' },
        { href: '#hall-of-fame', label: 'Bảng Vàng (34)' },
        { href: '#book', label: 'Unlock SAT 1600' },
        { href: '#ecosystem', label: 'Hệ sinh thái' },
        { href: '#programs', label: 'Khai giảng' },
      ],
      loginCta: 'Đăng nhập LMS',
    },
    hero: {
      badge: 'Khai giảng lớp SAT Core.3.8 1226 — 29/12',
      headline: 'Chinh Phục SAT Top 1% Thế Giới Từ Lớp 10',
      subheadline:
        'Lớp học trực tiếp cùng Thầy Nghiêm Đức An — nơi 20 học sinh chạm đỉnh 1600 tuyệt đối và 469+ học sinh vượt mốc 1500+ SAT bằng phương pháp tư duy chuẩn hóa.',
      primaryCta: 'Đăng ký Test đầu vào miễn phí',
      primaryHref: '#register',
      secondaryCta: 'Xem Bảng Vàng 34 học sinh',
      secondaryHref: '#hall-of-fame',
      kpis: [
        { value: '20', label: 'Điểm 1600 tuyệt đối' },
        { value: '469+', label: 'Điểm 1500+ SAT' },
        { value: '74%', label: 'Nhóm 1590–1600 không phải Chuyên Anh' },
        { value: '94%', label: 'Hoàn thành sớm ở lứa 2K9–2K10' },
      ],
    },
    proof: {
      badge: 'MINH CHỨNG BẰNG SỐ LIỆU THỰC TẾ',
      title: 'Sức mạnh của phương pháp tư duy chuẩn hóa',
      subtitle:
        'Phân tích từ 34 học sinh đạt 1590–1600 SAT cho thấy: nền tảng tư duy logic bài bản giúp học sinh khối Tự nhiên, Chuyên Tin, Chuyên Toán hay Không chuyên vẫn chạm đỉnh 1600 từ rất sớm.',
      viSchools: [
        {
          name: 'THPT Chuyên Hà Nội – Amsterdam',
          count: 11,
          detail: '7× 1600, 4× 1590 — Anh, Lý, Hóa, Địa, Trung',
        },
        {
          name: 'THPT Chu Văn An',
          count: 5,
          detail: '5× 1600 tuyệt đối — gồm 4 Chuyên Tin',
        },
        {
          name: 'THPT Chuyên Nguyễn Huệ',
          count: 5,
          detail: '1× 1600, 4× 1590 — 4 Chuyên Toán, 1 Pháp',
        },
        {
          name: 'THPT Chuyên Ngoại Ngữ',
          count: 4,
          detail: '2× 1600, 2× 1590 — Chuyên Anh',
        },
        {
          name: 'Các trường & gương mặt tiêu biểu khác',
          count: 9,
          detail:
            "HCV IPhO 2025, Á khoa CSP 2025, St. Joseph's Singapore, HB 100% Univ. of Sydney, Nguyễn Siêu, Việt Đức, Nguyễn Tất Thành, Archimedes, Nguyễn Thượng Hiền",
        },
      ],
      viTracks: [
        {
          name: 'Chuyên Tự Nhiên dẫn đầu',
          count: 12,
          detail: '9× 1600, 3× 1590 (Toán, Lý, Hóa, Tin)',
          accent: '#004488',
        },
        {
          name: 'Chuyên Anh',
          count: 9,
          detail: '6× 1600, 3× 1590',
          accent: '#003366',
        },
        {
          name: 'Trường CLC / Quốc tế / Không chuyên',
          count: 8,
          detail: '4× 1600, 4× 1590',
          accent: '#d99b00',
        },
        {
          name: 'Chuyên Ngữ khác & Xã hội',
          count: 5,
          detail: '1× 1600, 4× 1590 (Trung, Pháp, Địa)',
          accent: '#0284c7',
        },
      ],
    },
    hallOfFame: {
      badge: 'BẢNG VÀNG CÔNG KHAI & XÁC THỰC',
      title: '34 Học Sinh Đạt 1590–1600 SAT',
      subtitle:
        'Công khai đầy đủ họ tên, năm sinh và trường học của toàn bộ 20 học sinh đạt 1600 tuyệt đối cùng 14 học sinh đạt 1590 Top 1% thế giới.',
      tabAll: 'Tất cả (34)',
      tab1600: '1600 Tuyệt đối (20)',
      tab1590: '1590 Top 1% (14)',
      searchPlaceholder: 'Tìm theo họ tên, trường hoặc khối chuyên...',
      showAllLabel: 'Xem toàn bộ 34 học sinh',
      collapseLabel: 'Thu gọn danh sách',
      emptyState: 'Không tìm thấy học sinh phù hợp với từ khóa vừa nhập.',
      verifiedBadge: 'Xác thực',
    },
    bookSpotlight: {
      badge: 'ẤN PHẨM & HỌC LIỆU ĐỘC QUYỀN',
      headline: 'Sách Unlock SAT 1600',
      subtitle: 'Chủ biên bởi Thầy Nghiêm Đức An cùng 9 chuyên gia 1600 SAT',
      description:
        'Kết tinh tư duy làm bài, hệ thống nhận diện bẫy Digital SAT và chiến thuật chạm đỉnh 1550–1600 được đúc kết trực tiếp từ 9 chuyên gia đạt điểm tuyệt đối 1600 SAT — đóng vai trò giáo trình cốt lõi cho toàn bộ học viên.',
      bullets: [
        {
          title: 'Tư duy giải đề từ 9 chuyên gia 1600 SAT:',
          detail:
            'Chuẩn hóa cách phân tích logic Reading & Writing và tốc độ xử lý Math Module 2.',
        },
        {
          title: 'Hệ thống hóa Mindset 1600 & phân tích lỗi sai:',
          detail:
            'Tập trung phá vỡ ngưỡng điểm chững 1380–1480 cho cả học sinh khối Tự nhiên lẫn không chuyên.',
        },
        {
          title: 'Tích hợp trực tiếp vào lộ trình học:',
          detail:
            'Đi kèm hệ thống luyện đề chuẩn Bluebook và bài tập rèn phản xạ sau từng buổi.',
        },
      ],
      academicHighlight: {
        label: 'TRÍCH DẪN NỘI DUNG HỌC THUẬT TỪ KHÁCH MỜI',
        content:
          'Ấn phẩm trích dẫn các góc nhìn phân tích văn học & đọc hiểu học thuật từ khách mời TS. Benjamin D. VanWagoner — Giảng viên Khoa Văn học Anh & Văn học So sánh, Đại học Columbia (New York), người đồng hành giảng dạy trong chuỗi SAT Literature Masterclass.',
        // TODO: Insert verified bilingual quote from Dr. VanWagoner here
        verifiedQuote: undefined,
      },
      coverImage: undefined,
      coverTagline: '9 × 1600 SAT Specialists',
    },
    ecosystem: {
      badge: 'HỆ SINH THÁI HỌC TẬP 4 TRỤ CỘT',
      title: 'Quy trình khép kín từ lớp học tới phòng thi thật',
      subtitle:
        'Mọi học viên được đồng hành trọn vẹn từ giảng dạy trực tiếp, giáo trình chuẩn hóa đến nền tảng luyện đề Bluebook và báo cáo phụ huynh từng buổi.',
      pillars: [
        {
          index: '01',
          title: 'Thầy Nghiêm Đức An trực tiếp đứng lớp',
          description:
            'Trực tiếp giảng dạy cả lớp Offline tại Hà Nội và Online, theo sát tư duy và tiến độ bứt phá điểm số của từng học sinh.',
        },
        {
          index: '02',
          title: 'Giáo trình Unlock SAT 1600',
          description:
            'Biên soạn cùng 9 chuyên gia 1600 SAT, kết hợp trích dẫn nội dung học thuật từ khách mời TS. Benjamin D. VanWagoner (Đại học Columbia, New York) trong chuỗi SAT Literature Masterclass.',
        },
        {
          index: '03',
          title: 'Hệ thống thi thử chuẩn Bluebook (LMS)',
          description:
            'Mô phỏng chính xác giao diện thi thật, tích hợp máy tính đồ thị Desmos, thống kê thời gian làm bài và kho quản lý lỗi sai có hệ thống.',
        },
        {
          index: '04',
          title: 'Báo cáo chi tiết sau từng buổi học',
          description:
            'Gửi báo cáo tiến độ chi tiết tới phụ huynh và học sinh sau mỗi buổi học: điểm mạnh, lỗ hổng cần khắc phục và bài tập về nhà.',
        },
      ],
    },
    programs: {
      badge: 'CHƯƠNG TRÌNH SẮP KHAI GIẢNG',
      title: 'Lộ trình học trực tiếp cùng Thầy Nghiêm Đức An',
      subtitle:
        'Kiểm tra đầu vào chuẩn Bluebook miễn phí để đánh giá chính xác nền tảng và xếp lớp phù hợp mục tiêu 1500–1600 SAT.',
      viClass: {
        tag: 'ĐANG MỞ ĐĂNG KÝ',
        name: 'Lớp SAT Core.3.8 1226 — Khai giảng 29/12',
        schedule: 'Khai giảng ngày 29/12 • Lộ trình chuẩn hóa cho mục tiêu 1500+ từ lớp 10–11',
        format: 'Học trực tiếp Offline tại Hà Nội & Online tương tác thời gian thực',
        teacher: 'Thầy Nghiêm Đức An trực tiếp đứng lớp & kèm bài',
        points: [
          'Sử dụng trọn bộ giáo trình độc quyền Unlock SAT 1600 biên soạn cùng 9 chuyên gia 1600 SAT',
          'Tài khoản riêng trên hệ thống LMS chuẩn Bluebook có máy tính Desmos & Kho lỗi sai cá nhân',
          'Trợ giảng chấm chữa BTVN sát sao & gửi báo cáo tiến độ chi tiết về phụ huynh sau từng buổi',
          'Tặng bài Test đầu vào chuẩn Digital SAT để phân tích lỗ hổng trước khi khai giảng',
        ],
        primaryCta: 'Nhận lộ trình & Lịch test đầu vào',
        hotlineLabel: 'Zalo / Hotline tư vấn trực tiếp',
        hotlineDisplay: '081.235.8277',
        hotlineHref: 'tel:0812358277',
      },
    },
    register: {
      badge: 'ĐĂNG KÝ TEST ĐẦU VÀO MIỄN PHÍ',
      title: 'Nhận lộ trình & Lịch test Digital SAT',
      subtitle:
        'Điền thông tin để đội ngũ học thuật liên hệ sắp lịch kiểm tra đầu vào hoặc vào làm trực tiếp bài Bluebook Diagnostic trên hệ thống LMS.',
      directDiagnosticLabel: 'Hoặc làm bài Test đầu vào trực tuyến ngay →',
      contactTitle: 'Zalo / Hotline trực tiếp',
      contactValue: '081.235.8277',
      contactHref: 'tel:0812358277',
      contactNote: 'Phản hồi nhanh lịch test đầu vào và tư vấn lộ trình lớp SAT Core.3.8 1226.',
      submitLabel: 'Gửi đăng ký nhận lộ trình',
      successTitle: 'Đã ghi nhận thông tin đăng ký!',
      successBody:
        'Đội ngũ SAT Thủ Khoa Đức An sẽ liên hệ qua SĐT/Zalo trong thời gian sớm nhất. Bạn cũng có thể làm ngay bài kiểm tra đầu vào chuẩn Bluebook bên dưới.',
      openDiagnosticCta: 'Làm bài Test đầu vào Online ngay →',
      fields: {
        name: 'Họ tên phụ huynh / học sinh',
        namePlaceholder: 'Ví dụ: Nguyễn Minh Anh',
        contact: 'Số điện thoại / Zalo',
        contactPlaceholder: 'Ví dụ: 0912 345 678',
        third: 'Lớp & Trường đang học',
        thirdPlaceholder: 'Ví dụ: Lớp 10 Lý — Chuyên Hà Nội Amsterdam',
        fourth: 'Mục tiêu điểm SAT',
        fourthPlaceholder: 'Ví dụ: 1550+ (thi năm 2027)',
      },
    },
    footer: {
      brand: 'SAT THỦ KHOA ĐỨC AN',
      tagline: 'Hệ thống luyện thi Digital SAT & giáo trình Unlock SAT 1600.',
      lmsLinksTitle: 'Nền tảng học tập (LMS)',
      lmsLinks: [
        { href: '/login', label: 'Đăng nhập Học viên / Quản trị' },
        { href: '/diagnostic', label: 'Làm bài Test đầu vào Bluebook' },
      ],
      contactTitle: 'Liên hệ tư vấn',
      contactDisplay: 'Hotline / Zalo: 081.235.8277',
      contactHref: 'tel:0812358277',
      copyright: '© SAT Thủ Khoa Đức An. Bảo lưu mọi quyền.',
    },
  },

  en: {
    meta: {
      title: 'DUC AN SAT PREP — Global 1-on-1 Digital SAT Coaching (20 Perfect 1600s)',
      description:
        'Elite 1-on-1 online Digital SAT coaching in English from $49/90-min session. Powered by the Unlock SAT 1600 curriculum and the methodology behind 20 perfect 1600s and 469+ 1500+ scores.',
    },
    nav: {
      brand: 'DUC AN SAT PREP',
      brandSub: 'Global 1-on-1 Digital SAT Coaching',
      links: [
        { href: '#proof', label: 'Results' },
        { href: '#hall-of-fame', label: 'Hall of Fame (34)' },
        { href: '#book', label: 'Unlock SAT 1600' },
        { href: '#ecosystem', label: 'Methodology' },
        { href: '#programs', label: '1-on-1 Pricing' },
      ],
      loginCta: 'LMS Sign In',
    },
    hero: {
      badge: '2027 Digital SAT Intake • Worldwide Time Zones',
      headline: 'Breaking the 1600 Digital SAT Barrier — Even for Non-Native & STEM Students',
      subheadline:
        'Elite 1-on-1 online coaching in English, powered by the proven methodology behind 20 perfect 1600s and 469+ scores of 1500+.',
      primaryCta: 'Book a Free Bluebook Diagnostic',
      primaryHref: '#register',
      secondaryCta: 'View 1-on-1 Packages (From $49)',
      secondaryHref: '#programs',
      kpis: [
        { value: '20', label: 'Perfect 1600 SAT Scores' },
        { value: '469+', label: 'Scores of 1500+ (Top 1% Worldwide)' },
        { value: '74%', label: 'of 1590–1600 Scorers Are STEM / Non-English Track' },
        { value: '94%', label: 'Early Finishers (Grades 10–11)' },
      ],
    },
    proof: {
      badge: 'DATA-DRIVEN TRACK RECORD',
      title: 'Engineered for Non-Native & STEM High Achievers',
      subtitle:
        'Our verified cohort of 34 scorers at 1590–1600 proves that systematic logic—not native-speaker intuition—is the fastest route to a top-1% Digital SAT score.',
      enHighlights: [
        {
          stat: '74% (25 / 34)',
          title: 'The Non-Native & STEM Advantage',
          body: 'Over three-quarters of our 1590–1600 scorers come from Physics, Computer Science, Math, Chemistry, or non-English tracks—proving Digital SAT Reading & Writing is a structured logic exam, not a native-intuition test.',
        },
        {
          stat: '94% (32 / 34)',
          title: 'Early Finishers (Grades 10–11)',
          body: 'Nearly every top scorer completes the SAT in Grade 10 or 11, clearing the test well before Junior/Senior AP, IB, Olympiad, and college application deadlines.',
        },
      ],
      enAlumniTitle: 'Global Alumni Highlights',
      enAlumni: [
        {
          name: 'Vũ Nguyên Nguyên',
          score: '1600 SAT',
          achievement: 'IPhO 2025 Gold Medalist (International Physics Olympiad)',
        },
        {
          name: 'Hoàng Đăng Khánh',
          score: '1600 SAT',
          achievement: "St. Joseph's Institution (Singapore) — Youngest 1600 Scorer in Vietnam",
        },
        {
          name: 'Lê Khánh Nam',
          score: '1600 SAT',
          achievement: '100% Full Scholarship, University of Sydney',
        },
      ],
    },
    hallOfFame: {
      badge: 'TRANSPARENT FULL-NAME HALL OF FAME',
      title: '34 Verified 1590–1600 SAT Scorers',
      subtitle:
        'Every perfect 1600 (20 students) and 1590 top-1% scorer (14 students) listed transparently by full name, grade level, and academic track.',
      tabAll: 'All Top Scorers (34)',
      tab1600: 'Perfect 1600 (20)',
      tab1590: '1590 Scorers (14)',
      searchPlaceholder: 'Search by student name, school, or track...',
      showAllLabel: 'Show all 34 verified scorers',
      collapseLabel: 'Show fewer scorers',
      emptyState: 'No verified scorers match your search query.',
      verifiedBadge: 'Verified',
    },
    bookSpotlight: {
      badge: 'PROPRIETARY CURRICULUM',
      headline: 'Unlock SAT 1600',
      subtitle: 'Edited by Duc An alongside Nine 1600 SAT Specialists',
      description:
        'The core curriculum behind our 1-on-1 coaching program—distilling the exact logical frameworks, trap-elimination playbooks, and 1600-level strategies contributed by nine 1600 SAT specialists.',
      bullets: [
        {
          title: 'Co-Authored with Nine 1600 SAT Specialists:',
          detail:
            'Actionable Reading & Writing logic structures and Module 2 Math pacing strategies built from real perfect-score experience.',
        },
        {
          title: 'Engineered for the 1400 → 1550+ Breakthrough:',
          detail:
            'Built specifically to help non-native speakers and STEM-focused students overcome the toughest Digital SAT plateaus.',
        },
        {
          title: 'Integrated into Every 1-on-1 Session:',
          detail:
            'Paired directly with our Bluebook-style testing LMS and post-session mentor feedback reports.',
        },
      ],
      academicHighlight: {
        label: 'FEATURING QUOTED ACADEMIC INSIGHTS',
        content:
          'Includes quoted literary and analytical insights from guest lecturer Dr. Benjamin D. VanWagoner — Lecturer in the Department of English and Comparative Literature at Columbia University (New York), originally delivered during our exclusive SAT Literature Masterclass series.',
        // TODO: Insert verified bilingual quote from Dr. VanWagoner here
        verifiedQuote: undefined,
      },
      coverImage: undefined,
      coverTagline: '9 × 1600 SAT Specialists',
    },
    ecosystem: {
      badge: '4-PILLAR COACHING ECOSYSTEM',
      title: 'A Complete System Built for Measurable Score Gains',
      subtitle:
        'Every 1-on-1 student receives live English coaching, our proprietary Unlock SAT 1600 curriculum, Bluebook-accurate LMS analytics, and parent progress reports.',
      pillars: [
        {
          index: '01',
          title: 'Vetted 1-on-1 English Mentors',
          description:
            '90-minute live online sessions delivered by handpicked English-fluent mentors trained directly under our 20× 1600 methodology, overseen by Founder Duc An.',
        },
        {
          index: '02',
          title: 'Unlock SAT 1600 Curriculum',
          description:
            'Built around the Unlock SAT 1600 curriculum (co-authored with nine 1600 SAT specialists), featuring quoted academic literature insights from Columbia University guest lecturer Dr. Benjamin D. VanWagoner.',
        },
        {
          index: '03',
          title: 'Bluebook-Style Testing LMS',
          description:
            'Replicates the official Digital SAT interface with built-in Desmos graphing calculator, per-question timing analytics, and an automated error log.',
        },
        {
          index: '04',
          title: 'Post-Session Parent & Student Reports',
          description:
            'Detailed progress reports sent after every session covering strengths, recurring trap patterns, homework accuracy, and next-week priorities.',
        },
      ],
    },
    programs: {
      badge: 'TRANSPARENT 1-ON-1 TUITION',
      title: 'Global 1-on-1 Online Coaching Packages (In English)',
      subtitle:
        'Flexible scheduling across North America, Europe, Asia-Pacific, and Middle East time zones.',
      enPricing: {
        transparencyNote:
          'All 1-on-1 packages are taught live in English (90 mins/session) by our vetted mentor team using our complete Unlock SAT 1600 curriculum & Bluebook LMS. Worldwide time zones supported.',
        ctaLabel: 'Book Free Diagnostic for This Package',
        founderAnchor:
          'Looking for direct 1-on-1 strategy review with Founder Duc An? Limited waitlist slots available from $150/session.',
        packages: [
          {
            name: '1550+ Sprint',
            sessions: '10 Sessions (15 Hours)',
            price: '$600',
            perSession: '$60 / 90-min session • ~$40/hr',
            idealFor: 'Ideal for students at 1380–1460 targeting 1550+.',
            highlights: [
              'Full Unlock SAT 1600 trap-elimination playbook',
              'Targeted Module 2 Hard pacing & Desmos mastery',
              'Bluebook LMS access + post-session reports',
            ],
          },
          {
            name: 'Core Mastery',
            badge: 'Most Popular',
            sessions: '20 Sessions (30 Hours)',
            price: '$1,080',
            perSession: '$54 / 90-min session • ~$36/hr',
            idealFor: 'Complete R&W + Math system for students at 1200–1380 aiming for 1500–1550+.',
            highlights: [
              'Complete Unlock SAT 1600 R&W + Math framework',
              'Weekly adaptive Bluebook mocks & error-log review',
              'Detailed parent progress report after every session',
            ],
            featured: true,
          },
          {
            name: 'Full Intensive',
            sessions: '30 Sessions (45 Hours)',
            price: '$1,470',
            perSession: '$49 / 90-min session • ~$32.7/hr',
            idealFor: 'End-to-end foundation to 1500+ mastery.',
            highlights: [
              'Ground-up grammar, logic, and math rebuilding',
              'Full Unlock SAT 1600 curriculum + full mock series',
              'Dedicated study calendar through test day',
            ],
          },
        ],
      },
    },
    register: {
      badge: 'COMPLIMENTARY BLUEBOOK DIAGNOSTIC',
      title: 'Request Your Free Diagnostic & Study Plan',
      subtitle:
        'Receive a full Bluebook-style diagnostic evaluation and a tailored 1-on-1 roadmap for your 2027 Digital SAT target.',
      directDiagnosticLabel: 'Or launch the online Bluebook Diagnostic now →',
      contactTitle: 'Direct WhatsApp Admissions',
      contactValue: '+84 81 235 8277',
      contactHref: 'https://wa.me/84812358277',
      contactNote: 'Message us directly on WhatsApp for fast time-zone matching and mentor availability.',
      submitLabel: 'Request Free Bluebook Diagnostic',
      successTitle: 'Diagnostic Request Received!',
      successBody:
        'Our admissions team will reach out shortly via WhatsApp/Email to confirm your time-zone slot. You can also start the online Bluebook Diagnostic immediately below.',
      openDiagnosticCta: 'Start Online Bluebook Diagnostic →',
      fields: {
        name: 'Student / Parent Name',
        namePlaceholder: 'e.g., Alex Nguyen',
        contact: 'WhatsApp or Email',
        contactPlaceholder: 'e.g., +1 415 555 0199 / parent@email.com',
        third: 'Current Score (or Mock)',
        thirdPlaceholder: 'e.g., 1340 Bluebook Practice #4',
        fourth: 'Target 2027 Test Date',
        fourthPlaceholder: 'e.g., March 2027 or May 2027',
        fifth: 'Time Zone',
        fifthPlaceholder: 'e.g., EST (UTC-5), PST, GMT, SGT',
        checkboxLabel:
          'I understand the complimentary diagnostic is reserved for prospective 1-on-1 students, with packages starting at $49 per 90-minute session.',
        checkboxError:
          'Please confirm the 1-on-1 tuition acknowledgment checkbox before submitting.',
      },
    },
    footer: {
      brand: 'DUC AN SAT PREP',
      tagline: 'Global 1-on-1 Digital SAT Coaching & Unlock SAT 1600 Curriculum.',
      lmsLinksTitle: 'Student Platform (LMS)',
      lmsLinks: [
        { href: '/login', label: 'Student & Mentor Sign In' },
        { href: '/diagnostic', label: 'Online Bluebook Diagnostic' },
      ],
      contactTitle: 'Global Admissions',
      contactDisplay: 'WhatsApp: +84 81 235 8277',
      contactHref: 'https://wa.me/84812358277',
      copyright: '© DUC AN SAT PREP. All rights reserved.',
    },
  },
};
