export type LandingLang = 'vi' | 'en';

export interface BookBullet {
  lead: string;
  body: string;
}

export interface EcosystemPillar {
  number: string;
  title: string;
  body: string;
}

export interface PricingTier {
  name: string;
  badge?: string;
  sessions: string;
  price: string;
  unitPrice: string;
  description: string;
  popular?: boolean;
}

export interface LandingCopy {
  meta: {
    title: string;
    description: string;
  };
  nav: {
    brand: string;
    brandSub: string;
    links: {
      proof: string;
      hallOfFame: string;
      book: string;
      ecosystem: string;
      programs: string;
      register: string;
    };
    login: string;
    diagnosticCta: string;
  };
  hero: {
    badge: string;
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
    kpis: Array<{ value: string; label: string }>;
  };
  proof: {
    eyebrow: string;
    title: string;
    subtitle: string;
    viSchoolsTitle: string;
    viSchoolsNote: string;
    viTracksTitle: string;
    viTracksNote: string;
    enHighlights: Array<{
      stat: string;
      title: string;
      body: string;
    }>;
    enAlumniTitle: string;
    enAlumni: Array<{
      name: string;
      score: string;
      credential: string;
    }>;
  };
  hallOfFame: {
    eyebrow: string;
    title: string;
    subtitle: string;
    filterAll: string;
    filter1600: string;
    filter1590: string;
    searchPlaceholder: string;
    showAll: string;
    showLess: string;
    emptyText: string;
    verifiedTag: string;
  };
  bookSpotlight: {
    badge: string;
    title: string;
    subtitle: string;
    description: string;
    coverEyebrow: string;
    coverTitle: string;
    coverSubtitle: string;
    coverFooter: string;
    bullets: BookBullet[];
    academicBoxLabel: string;
    academicBoxBody: string;
    // TODO: Insert verified bilingual quote from Dr. VanWagoner here
    verifiedQuotePlaceholder?: string;
  };
  ecosystem: {
    eyebrow: string;
    title: string;
    subtitle: string;
    pillars: EcosystemPillar[];
  };
  programs: {
    eyebrow: string;
    title: string;
    subtitle: string;
    viClass: {
      badge: string;
      name: string;
      schedule: string;
      format: string;
      highlights: string[];
      ctaPrimary: string;
      ctaHotline: string;
    };
    enPricing: {
      note: string;
      tiers: PricingTier[];
      ctaLabel: string;
      founderAnchor: string;
    };
  };
  register: {
    eyebrow: string;
    title: string;
    subtitle: string;
    submitLabel: string;
    submittedTitle: string;
    submittedBody: string;
    openBluebookCta: string;
    hotlineLabel: string;
    hotlineDisplay: string;
    hotlineHref: string;
    viFields: {
      name: string;
      phone: string;
      school: string;
      target: string;
    };
    enFields: {
      name: string;
      contact: string;
      currentScore: string;
      testDate: string;
      timezone: string;
      consentLabel: string;
      consentError: string;
    };
    validationError: string;
  };
  footer: {
    tagline: string;
    lmsLinksTitle: string;
    lmsLogin: string;
    lmsDiagnostic: string;
    contactTitle: string;
    copyright: string;
  };
}

export const LANDING_CONTENT: Record<LandingLang, LandingCopy> = {
  vi: {
    meta: {
      title: 'SAT Thủ Khoa Đức An — 20 Điểm 1600 Tuyệt Đối & 469+ Điểm 1500+ SAT',
      description:
        'Lớp Digital SAT trực tiếp cùng Thầy Nghiêm Đức An (Offline Hà Nội & Online). 20 học sinh đạt 1600 tuyệt đối, 469+ học sinh 1500+, giáo trình Unlock SAT 1600 biên soạn cùng 9 chuyên gia 1600 SAT.',
    },
    nav: {
      brand: 'SAT THỦ KHOA ĐỨC AN',
      brandSub: 'Digital SAT Prep & Bluebook LMS',
      links: {
        proof: 'Số liệu',
        hallOfFame: 'Bảng Vàng 34 HS',
        book: 'Unlock SAT 1600',
        ecosystem: 'Hệ sinh thái',
        programs: 'Lịch khai giảng',
        register: 'Đăng ký Test',
      },
      login: 'Đăng nhập LMS',
      diagnosticCta: 'Test đầu vào',
    },
    hero: {
      badge: 'Khai giảng lớp SAT Core.3.8 1226 — 29/12',
      headline: 'Chinh Phục SAT Top 1% Thế Giới Từ Lớp 10',
      subheadline:
        'Lớp học trực tiếp cùng Thầy Nghiêm Đức An — nơi 20 học sinh chạm đỉnh 1600 tuyệt đối và 469+ học sinh vượt mốc 1500+ SAT bằng phương pháp tư duy chuẩn hóa.',
      primaryCta: 'Đăng ký Test đầu vào miễn phí',
      secondaryCta: 'Xem Bảng Vàng 34 học sinh',
      kpis: [
        { value: '20', label: 'Điểm 1600 tuyệt đối' },
        { value: '469+', label: 'Điểm 1500+ SAT' },
        { value: '74%', label: 'Nhóm 1590–1600 không phải Chuyên Anh' },
        { value: '94%', label: 'Hoàn thành sớm ở lứa 2K9–2K10' },
      ],
    },
    proof: {
      eyebrow: 'CHỨNG THỰC BẰNG DỮ LIỆU',
      title: 'Sức Mạnh Của Tư Duy Chuẩn Hóa — Không Phụ Thuộc Chuyên Anh',
      subtitle:
        'Phân tích đầy đủ 34 học sinh đạt 1590–1600 SAT cho thấy phương pháp logic giúp học sinh khối Tự nhiên, trường CLC và không chuyên bứt phá vượt bậc.',
      viSchoolsTitle: 'Thống kê theo trường (34 học sinh 1590–1600)',
      viSchoolsNote: 'Dữ liệu công khai đầy đủ họ tên ở Bảng Vàng phía dưới',
      viTracksTitle: 'Giải mã 74% không phải Chuyên Anh',
      viTracksNote: '25/34 học sinh đạt 1590–1600 đến từ khối Tự nhiên, CLC/Quốc tế hoặc Chuyên ngữ khác',
      enHighlights: [],
      enAlumniTitle: '',
      enAlumni: [],
    },
    hallOfFame: {
      eyebrow: 'BẢNG VÀNG MINH BẠCH',
      title: 'Bảng Vàng Công Khai 34 Học Sinh Đạt 1590–1600 SAT',
      subtitle:
        'Công khai đầy đủ họ tên thật của 20 học sinh đạt 1600 tuyệt đối và 14 học sinh đạt 1590 SAT (Top 1% thế giới).',
      filterAll: 'Tất cả (34)',
      filter1600: '1600 Tuyệt đối (20)',
      filter1590: '1590 Top 1% (14)',
      searchPlaceholder: 'Tìm theo tên học sinh hoặc trường...',
      showAll: 'Xem toàn bộ 34 học sinh',
      showLess: 'Thu gọn danh sách',
      emptyText: 'Không tìm thấy học sinh phù hợp với từ khóa.',
      verifiedTag: 'Xác thực',
    },
    bookSpotlight: {
      badge: 'ẤN PHẨM & HỌC LIỆU ĐỘC QUYỀN',
      title: 'Sách Unlock SAT 1600',
      subtitle: 'Chủ biên bởi Thầy Nghiêm Đức An cùng 9 chuyên gia 1600 SAT',
      description:
        'Kết tinh tư duy làm bài, hệ thống nhận diện bẫy Digital SAT và chiến thuật chạm đỉnh 1550–1600 được đúc kết trực tiếp từ 9 chuyên gia đạt điểm tuyệt đối 1600 SAT — đóng vai trò giáo trình cốt lõi cho toàn bộ học viên.',
      coverEyebrow: 'PROPRIETARY EDITION',
      coverTitle: 'UNLOCK SAT 1600',
      coverSubtitle: '9 × 1600 SAT Specialists',
      coverFooter: 'Edited by Nghiêm Đức An',
      bullets: [
        {
          lead: 'Tư duy giải đề từ 9 chuyên gia 1600 SAT:',
          body: 'Chuẩn hóa cách phân tích logic Reading & Writing và tốc độ xử lý Math Module 2.',
        },
        {
          lead: 'Hệ thống hóa Mindset 1600 & phân tích lỗi sai:',
          body: 'Tập trung phá vỡ ngưỡng điểm chững 1380–1480 cho cả học sinh khối Tự nhiên lẫn không chuyên.',
        },
        {
          lead: 'Tích hợp trực tiếp vào lộ trình học:',
          body: 'Đi kèm hệ thống luyện đề chuẩn Bluebook và bài tập rèn phản xạ sau từng buổi.',
        },
      ],
      academicBoxLabel: 'TRÍCH DẪN NỘI DUNG HỌC THUẬT TỪ KHÁCH MỜI',
      academicBoxBody:
        'Ấn phẩm trích dẫn các góc nhìn phân tích văn học & đọc hiểu học thuật từ khách mời TS. Benjamin D. VanWagoner — Giảng viên Khoa Văn học Anh & Văn học So sánh, Đại học Columbia (New York), người đồng hành giảng dạy trong chuỗi SAT Literature Masterclass.',
      // TODO: Insert verified bilingual quote from Dr. VanWagoner here
    },
    ecosystem: {
      eyebrow: 'HỆ SINH THÁI 4 TRỤ CỘT',
      title: 'Quy Trình Đào Tạo Khép Kín Hướng Tới 1550–1600',
      subtitle:
        'Kết hợp giảng dạy trực tiếp, giáo trình Unlock SAT 1600, nền tảng thi thử Bluebook LMS và theo dõi tiến độ từng buổi.',
      pillars: [
        {
          number: '01',
          title: 'Thầy Nghiêm Đức An trực tiếp đứng lớp',
          body: 'Giảng dạy trực tiếp (Offline tại Hà Nội & Online), kèm sát tư duy làm bài và tiến độ cá nhân của từng học sinh từ nền tảng đến giai đoạn về đích.',
        },
        {
          number: '02',
          title: 'Giáo trình Unlock SAT 1600',
          body: 'Biên soạn cùng 9 chuyên gia 1600 SAT, kết hợp trích dẫn nội dung học thuật từ khách mời TS. Benjamin D. VanWagoner (Giảng viên Khoa Văn học Anh & Văn học So sánh, Đại học Columbia, New York) từ chuỗi SAT Literature Masterclass.',
        },
        {
          number: '03',
          title: 'Hệ thống thi thử chuẩn Bluebook (LMS)',
          body: 'Mô phỏng chính xác giao diện thi Digital SAT thật, tích hợp máy tính đồ thị Desmos, thống kê thời gian làm từng câu và quản lý kho lỗi sai cá nhân hóa.',
        },
        {
          number: '04',
          title: 'Báo cáo chi tiết sau từng buổi học',
          body: 'Gửi báo cáo tiến độ chi tiết tới phụ huynh và học sinh sau mỗi buổi học: điểm mạnh, lỗ hổng cần khắc phục, mức độ chuyên cần và bài tập về nhà.',
        },
      ],
    },
    programs: {
      eyebrow: 'CHƯƠNG TRÌNH & LỊCH KHAI GIẢNG',
      title: 'Khóa Học Sắp Khai Giảng',
      subtitle: 'Lộ trình bài bản giúp học sinh lớp 10–11 hoàn thành sớm mục tiêu 1500–1600 SAT.',
      viClass: {
        badge: 'KHAI GIẢNG 29/12 • OFFLINE HÀ NỘI & ONLINE',
        name: 'Lớp SAT Core.3.8 1226',
        schedule: 'Khai giảng ngày 29/12 • Thầy Nghiêm Đức An trực tiếp giảng dạy',
        format: 'Học Offline tại Hà Nội kết hợp Online tương tác trực tiếp',
        highlights: [
          'Sử dụng trọn bộ giáo trình độc quyền Unlock SAT 1600 biên soạn cùng 9 chuyên gia 1600 SAT.',
          'Tài khoản luyện đề chuẩn Bluebook tích hợp Desmos & kho lỗi sai trên hệ thống LMS.',
          'Trợ giảng chấm chữa BTVN & gửi báo cáo chi tiết về phụ huynh sau từng buổi học.',
          'Kiểm tra đầu vào miễn phí để đánh giá chính xác năng lực và xếp lộ trình phù hợp.',
        ],
        ctaPrimary: 'Nhận lộ trình & Lịch test đầu vào',
        ctaHotline: 'Tư vấn Zalo / Hotline: 081.235.8277',
      },
      enPricing: {
        note: '',
        tiers: [],
        ctaLabel: '',
        founderAnchor: '',
      },
    },
    register: {
      eyebrow: 'ĐĂNG KÝ TEST ĐẦU VÀO MIỄN PHÍ',
      title: 'Nhận Đánh Giá Năng Lực & Lộ Trình SAT Cá Nhân Hóa',
      subtitle:
        'Để lại thông tin để nhận lịch test đầu vào và tư vấn lộ trình lớp SAT Core.3.8 1226, hoặc vào làm bài Diagnostic trực tiếp trên hệ thống Bluebook LMS.',
      submitLabel: 'Gửi đăng ký nhận lộ trình',
      submittedTitle: 'Đã ghi nhận thông tin đăng ký',
      submittedBody:
        'Đội ngũ SAT Thủ Khoa Đức An sẽ liên hệ qua Zalo/SĐT trong thời gian sớm nhất. Bạn cũng có thể bắt đầu làm bài Test đầu vào trực tuyến ngay bây giờ.',
      openBluebookCta: 'Vào làm bài Test đầu vào ngay →',
      hotlineLabel: 'Liên hệ nhanh qua Zalo / Hotline',
      hotlineDisplay: '081.235.8277',
      hotlineHref: 'tel:0812358277',
      viFields: {
        name: 'Họ tên phụ huynh / học sinh',
        phone: 'Số điện thoại / Zalo',
        school: 'Lớp & Trường đang theo học',
        target: 'Mục tiêu điểm SAT (VD: 1500+, 1550+)',
      },
      enFields: {
        name: '',
        contact: '',
        currentScore: '',
        testDate: '',
        timezone: '',
        consentLabel: '',
        consentError: '',
      },
      validationError: 'Vui lòng điền đầy đủ họ tên và số điện thoại/Zalo hợp lệ.',
    },
    footer: {
      tagline: 'Hệ thống luyện thi Digital SAT & Bluebook LMS — 20 điểm 1600 tuyệt đối, 469+ điểm 1500+.',
      lmsLinksTitle: 'Nền tảng học tập LMS',
      lmsLogin: 'Đăng nhập Học sinh / Giáo viên',
      lmsDiagnostic: 'Thi thử đầu vào (Diagnostic)',
      contactTitle: 'Liên hệ tư vấn',
      copyright: '© 2026 SAT Thủ Khoa Đức An. All rights reserved.',
    },
  },

  en: {
    meta: {
      title: 'DUC AN SAT PREP — Global 1-on-1 Digital SAT Coaching (20 Perfect 1600s)',
      description:
        'Elite 1-on-1 online Digital SAT coaching in English from $49/90-min session. Built on the Unlock SAT 1600 curriculum co-authored with nine 1600 SAT specialists.',
    },
    nav: {
      brand: 'DUC AN SAT PREP',
      brandSub: 'Global 1-on-1 Digital SAT Coaching',
      links: {
        proof: 'Why It Works',
        hallOfFame: '34 Top Scorers',
        book: 'Unlock SAT 1600',
        ecosystem: 'Methodology',
        programs: '1-on-1 Pricing',
        register: 'Book Diagnostic',
      },
      login: 'Student Portal',
      diagnosticCta: 'Free Diagnostic',
    },
    hero: {
      badge: '2027 Digital SAT Intake • Worldwide Time Zones',
      headline: 'Breaking the 1600 Digital SAT Barrier — Even for Non-Native & STEM Students',
      subheadline:
        'Elite 1-on-1 online coaching in English, powered by the proven methodology behind 20 perfect 1600s and 469+ scores of 1500+.',
      primaryCta: 'Book a Free Bluebook Diagnostic',
      secondaryCta: 'View 1-on-1 Packages (From $49)',
      kpis: [
        { value: '20', label: 'Perfect 1600 SAT Scores' },
        { value: '469+', label: 'Scores of 1500+ (Top 1% Worldwide)' },
        { value: '74%', label: 'of 1590–1600 Scorers Are STEM / Non-English Track' },
        { value: '94%', label: 'Early Finishers (Grades 10–11)' },
      ],
    },
    proof: {
      eyebrow: 'DATA-DRIVEN PROOF',
      title: 'Structured Logic Beats Native Intuition on the Digital SAT',
      subtitle:
        'Our verified record of 34 students scoring 1590–1600 proves that systematic analytical frameworks unlock Top 1% results across international curricula.',
      viSchoolsTitle: '',
      viSchoolsNote: '',
      viTracksTitle: '',
      viTracksNote: '',
      enHighlights: [
        {
          stat: '74% (25 / 34)',
          title: 'The Non-Native & STEM Advantage',
          body: 'Proving Digital SAT Reading & Writing is a structured logic exam, not a native-intuition test. STEM-focused and non-native students consistently reach 1590–1600 with our systematic trap-elimination method.',
        },
        {
          stat: '94% (32 / 34)',
          title: 'Early Finishers in Grades 10–11',
          body: 'Nearly all of our top scorers complete the SAT in Grade 10 or early Grade 11—clearing the test well before the Junior/Senior AP, IB, and college application crunch.',
        },
      ],
      enAlumniTitle: 'Global Alumni Highlights',
      enAlumni: [
        {
          name: 'Vũ Nguyên Nguyên',
          score: '1600 SAT',
          credential: 'IPhO 2025 Gold Medalist (International Physics Olympiad)',
        },
        {
          name: 'Hoàng Đăng Khánh',
          score: '1600 SAT',
          credential: "St. Joseph's Institution (Singapore), Youngest 1600 Scorer in Vietnam",
        },
        {
          name: 'Lê Khánh Nam',
          score: '1600 SAT',
          credential: '100% Full Scholarship, University of Sydney',
        },
      ],
    },
    hallOfFame: {
      eyebrow: 'FULL-NAME HALL OF FAME',
      title: '34 Verified Top Scorers (1590–1600 SAT)',
      subtitle:
        'Every single name is publicly documented—20 perfect 1600 scorers and 14 verified 1590 scorers across STEM, international, and honors tracks.',
      filterAll: 'All Top Scorers (34)',
      filter1600: 'Perfect 1600 (20)',
      filter1590: '1590 Scorers (14)',
      searchPlaceholder: 'Search by student name or academic track...',
      showAll: 'Show all 34 verified scorers',
      showLess: 'Show fewer scorers',
      emptyText: 'No verified scorers match your search query.',
      verifiedTag: 'Verified',
    },
    bookSpotlight: {
      badge: 'PROPRIETARY CURRICULUM',
      title: 'Unlock SAT 1600',
      subtitle: 'Edited by Duc An alongside Nine 1600 SAT Specialists',
      description:
        'The core curriculum behind our 1-on-1 coaching program—distilling the exact logical frameworks, trap-elimination playbooks, and 1600-level strategies contributed by nine perfect-scoring SAT specialists.',
      coverEyebrow: 'PROPRIETARY CURRICULUM',
      coverTitle: 'UNLOCK SAT 1600',
      coverSubtitle: '9 × 1600 SAT Specialists',
      coverFooter: 'Edited by Duc An',
      bullets: [
        {
          lead: 'Co-Authored with Nine 1600 SAT Specialists:',
          body: 'Actionable Reading & Writing logic structures and Module 2 Math pacing strategies built from real perfect-score experience.',
        },
        {
          lead: 'Engineered for the 1400 → 1550+ Breakthrough:',
          body: 'Built specifically to help non-native speakers and STEM-focused students overcome the toughest Digital SAT plateaus.',
        },
        {
          lead: 'Integrated into Every 1-on-1 Session:',
          body: 'Paired directly with our Bluebook-style testing LMS and post-session mentor feedback reports.',
        },
      ],
      academicBoxLabel: 'FEATURING QUOTED ACADEMIC INSIGHTS',
      academicBoxBody:
        'Includes quoted literary and analytical insights from guest lecturer Dr. Benjamin D. VanWagoner — Lecturer in the Department of English and Comparative Literature at Columbia University (New York), originally delivered during our exclusive SAT Literature Masterclass series.',
      // TODO: Insert verified bilingual quote from Dr. VanWagoner here
    },
    ecosystem: {
      eyebrow: '4-PILLAR COACHING ECOSYSTEM',
      title: 'Built for Measurable, Repeatable Top 1% Gains',
      subtitle:
        'Every 1-on-1 student receives live English coaching, the Unlock SAT 1600 curriculum, our Bluebook-accurate LMS, and transparent parent progress reports.',
      pillars: [
        {
          number: '01',
          title: 'Vetted 1-on-1 English Mentors',
          body: '90-minute live online sessions delivered by handpicked English-fluent mentors trained directly under our 20× 1600 methodology, overseen by Founder Duc An.',
        },
        {
          number: '02',
          title: 'Unlock SAT 1600 Curriculum',
          body: 'Built around the Unlock SAT 1600 curriculum (co-authored with nine 1600 SAT specialists), featuring quoted academic literature insights from Columbia University guest lecturer Dr. Benjamin D. VanWagoner.',
        },
        {
          number: '03',
          title: 'Bluebook-Accurate Testing LMS',
          body: 'Authentic Digital SAT interface with built-in Desmos graphing calculator, per-question pacing analytics, and a structured personal error log.',
        },
        {
          number: '04',
          title: 'Post-Session Progress Reports',
          body: 'Detailed progress reports sent to parents and students after every session—tracking strengths, recurring error patterns, and targeted homework.',
        },
      ],
    },
    programs: {
      eyebrow: 'TRANSPARENT TUITION',
      title: 'Global 1-on-1 Online Coaching Packages (In English)',
      subtitle:
        'Structured packages designed for serious international & bilingual students targeting 1500–1600.',
      viClass: {
        badge: '',
        name: '',
        schedule: '',
        format: '',
        highlights: [],
        ctaPrimary: '',
        ctaHotline: '',
      },
      enPricing: {
        note: 'All 1-on-1 packages are taught live in English (90 mins/session) by our vetted mentor team using our complete Unlock SAT 1600 curriculum & Bluebook LMS. Worldwide time zones supported.',
        tiers: [
          {
            name: '1550+ Sprint',
            sessions: '10 Sessions (15 Hours)',
            price: '$600',
            unitPrice: '$60 / 90-min session • ~$40/hr',
            description: 'Ideal for students at 1380–1460 targeting 1550+.',
          },
          {
            name: 'Core Mastery',
            badge: 'Most Popular',
            sessions: '20 Sessions (30 Hours)',
            price: '$1,080',
            unitPrice: '$54 / 90-min session • ~$36/hr',
            description: 'Complete R&W + Math system for students at 1200–1380 aiming for 1500–1550+.',
            popular: true,
          },
          {
            name: 'Full Intensive',
            sessions: '30 Sessions (45 Hours)',
            price: '$1,470',
            unitPrice: '$49 / 90-min session • ~$32.7/hr',
            description: 'End-to-end foundation to 1500+ mastery.',
          },
        ],
        ctaLabel: 'Book Complimentary Diagnostic',
        founderAnchor:
          'Looking for direct 1-on-1 strategy review with Founder Duc An? Limited waitlist slots available from $150/session.',
      },
    },
    register: {
      eyebrow: 'COMPLIMENTARY BLUEBOOK DIAGNOSTIC',
      title: 'Reserve Your Diagnostic & 1-on-1 Study Plan',
      subtitle:
        'Complete a real Bluebook-style diagnostic and receive a detailed skill breakdown with a personalized 1-on-1 coaching roadmap.',
      submitLabel: 'Request Diagnostic & Roadmap',
      submittedTitle: 'Diagnostic Request Received',
      submittedBody:
        'Thank you. Our academic coordinator will follow up via WhatsApp or Email shortly. You may also launch our online Bluebook Diagnostic directly below.',
      openBluebookCta: 'Launch Online Bluebook Diagnostic →',
      hotlineLabel: 'Direct WhatsApp Admissions',
      hotlineDisplay: '+84 81 235 8277',
      hotlineHref: 'https://wa.me/84812358277',
      viFields: {
        name: '',
        phone: '',
        school: '',
        target: '',
      },
      enFields: {
        name: 'Student / Parent Full Name',
        contact: 'WhatsApp Number or Email',
        currentScore: 'Current SAT / Mock Score (e.g., 1350 or First Time)',
        testDate: 'Target 2027 Test Date (e.g., March / May / August 2027)',
        timezone: 'Time Zone (e.g., EST, PST, GMT, SGT)',
        consentLabel:
          'I understand the complimentary diagnostic is reserved for prospective 1-on-1 students, with packages starting at $49 per 90-minute session.',
        consentError: 'Please confirm the 1-on-1 tuition eligibility checkbox before submitting.',
      },
      validationError: 'Please complete your name and WhatsApp/Email contact.',
    },
    footer: {
      tagline:
        'Global 1-on-1 Digital SAT Coaching & Bluebook LMS — 20 Perfect 1600s and 469+ scores of 1500+.',
      lmsLinksTitle: 'Learning Platform',
      lmsLogin: 'Student & Mentor Login',
      lmsDiagnostic: 'Bluebook Diagnostic Portal',
      contactTitle: 'Admissions Contact',
      copyright: '© 2026 DUC AN SAT PREP. All rights reserved.',
    },
  },
};
