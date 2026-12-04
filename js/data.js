'use strict';
// ===== Dữ liệu bản đồ Hà Nội (toạ độ ô, mỗi ô 16px) =====
// Bản đồ đã được nén/giản lược để chơi được, giữ đúng vị trí tương đối giữa các địa danh.

G.RIVER = {
  cx: y => 270 + 4 * Math.sin(y / 40),
  hw: () => 8
};

G.LAKES = [
  { id: 'hotay', name: 'Hồ Tây', cx: 148, cy: 56, rx: 30, ry: 22, kind: 2, wobble: 0.07 },
  { id: 'trucbach', name: 'Hồ Trúc Bạch', cx: 178, cy: 88, rx: 7, ry: 5, kind: 2, wobble: 0.05 },
  { id: 'hoankiem', name: 'Hồ Hoàn Kiếm', cx: 214, cy: 152, rx: 8, ry: 14, kind: 3, wobble: 0.03 },
  { id: 'linhdam', name: 'Hồ Linh Đàm', cx: 154, cy: 266, rx: 11, ry: 8, kind: 2, wobble: 0.08 },
  { id: 'thienquang', name: 'Hồ Thiền Quang', cx: 194, cy: 201, rx: 4, ry: 3, kind: 2, wobble: 0.05 },
  { id: 'motcot', name: 'Ao Linh Chiểu', cx: 141, cy: 109, rx: 3, ry: 3, kind: 2, wobble: 0 }
];

// Đường lớn: [tên, độ rộng, [[x,y],...]]
G.ROADS = [
  ['Phạm Văn Đồng', 4, [[40, 6], [40, 186], [55, 215], [70, 240]]],
  ['Võ Chí Công', 3, [[40, 40], [90, 34], [130, 28], [184, 26], [205, 22]]],
  ['Cầu Nhật Tân', 3, [[205, 22], [300, 22]]],
  ['Võ Nguyên Giáp', 3, [[300, 22], [359, 22]]],
  ['Xuân Thủy - Cầu Giấy - Kim Mã', 3, [[0, 136], [202, 136]]],
  ['Liễu Giai', 3, [[118, 80], [118, 136]]],
  ['Lạc Long Quân', 3, [[118, 80], [110, 60], [114, 40], [130, 28]]],
  ['Thanh Niên', 3, [[118, 80], [196, 80]]],
  ['Hùng Vương', 3, [[155, 80], [155, 136]]],
  ['Phan Đình Phùng', 3, [[155, 94], [200, 94]]],
  ['Đinh Tiên Hoàng', 3, [[202, 134], [226, 134], [226, 170], [202, 170], [202, 134]]],
  ['Tràng Tiền', 3, [[226, 165], [258, 165]]],
  ['Chương Dương', 3, [[226, 136], [300, 136]]],
  ['Nguyễn Văn Cừ', 3, [[300, 136], [359, 136]]],
  ['Trần Hưng Đạo', 3, [[172, 180], [258, 180]]],
  ['Lê Duẩn - Giải Phóng', 4, [[172, 136], [172, 299]]],
  ['Đại Cồ Việt', 3, [[172, 195], [258, 195]]],
  ['Minh Khai', 3, [[172, 210], [256, 210]]],
  ['Cầu Vĩnh Tuy', 3, [[256, 210], [300, 210]]],
  ['Nguyễn Văn Linh', 3, [[300, 210], [359, 210]]],
  ['Bà Triệu - Lò Đúc', 3, [[226, 170], [226, 210]]],
  ['Trần Duy Hưng', 4, [[85, 136], [85, 150], [92, 175], [98, 210]]],
  ['Tây Sơn', 3, [[152, 136], [138, 176]]],
  ['Nguyễn Trãi', 4, [[138, 176], [30, 284]]],
  ['Nguyễn Chí Thanh', 3, [[105, 136], [105, 176]]],
  ['Nguyễn Xiển', 3, [[122, 192], [140, 240], [172, 250]]],
  ['Nguyễn Hữu Thọ', 2, [[137, 253], [168, 253], [168, 279], [137, 279], [137, 253]]],
  ['Ngọc Lâm - Nguyễn Văn Cừ', 3, [[300, 22], [300, 262]]]
];

// Đường sắt Bắc - Nam (đoạn trong bản đồ)
G.RAIL = [[187, 299], [187, 150], [190, 140], [196, 130], [204, 124], [214, 121], [232, 121], [300, 121], [359, 121]];

// ===== Địa danh =====
// draw: tên hàm vẽ; interior: loại nội thất có thể bước vào
G.LANDMARKS = [
  { id: 'thaprua', name: 'Tháp Rùa', x: 213, y: 153, w: 2, h: 2, draw: 'thaprua', inWater: true, light: '#ffd890',
    info: 'Tháp Rùa xây cuối thế kỷ XIX trên gò Rùa giữa hồ Hoàn Kiếm. Về đêm tháp lên đèn vàng rực, soi bóng xuống mặt hồ xanh.' },
  { id: 'denngocson', name: 'Đền Ngọc Sơn', x: 212, y: 140, w: 3, h: 3, draw: 'temple', interior: 'temple',
    info: 'Đền thờ Đức Thánh Trần, Văn Xương Đế Quân. Thắp hương tại đây để hồi linh lực và lưu hành trình.' },
  { id: 'thapbut', name: 'Tháp Bút - Đài Nghiên', x: 222, y: 142, w: 1, h: 2, draw: 'thapbut',
    info: 'Tháp Bút với dòng chữ "Tả Thanh Thiên" - viết lên trời xanh. Cạnh đó là cổng dẫn vào cầu Thê Húc.' },
  { id: 'hamcamap', name: 'Hàm Cá Mập', x: 209, y: 128, w: 7, h: 5, draw: 'hamcamap',
    info: 'Tòa nhà ở quảng trường Đông Kinh Nghĩa Thục, quán cà phê tầng thượng nhìn thẳng ra hồ Gươm.' },
  { id: 'lythaito', name: 'Tượng đài Lý Thái Tổ', x: 229, y: 151, w: 3, h: 3, draw: 'statue',
    info: 'Tượng đài vua Lý Thái Tổ (974-1028), người dời đô về Thăng Long năm 1010.' },
  { id: 'buudien', name: 'Bưu điện Hà Nội', x: 229, y: 144, w: 6, h: 5, draw: 'buudien',
    info: 'Bưu điện Bờ Hồ với tháp đồng hồ quen thuộc, nơi hẹn hò của bao thế hệ người Hà Nội.' },
  { id: 'nganhang', name: 'Ngân hàng Nhà nước', x: 240, y: 150, w: 6, h: 5, draw: 'nganhang',
    info: 'Trụ sở Ngân hàng Nhà nước Việt Nam, kiến trúc Đông Dương với mái vòm và hàng cột đá.' },
  { id: 'nhahat', name: 'Nhà Hát Lớn Hà Nội', x: 232, y: 157, w: 7, h: 5, draw: 'nhahat',
    info: 'Nhà hát Lớn khánh thành năm 1911, phỏng theo Opéra Garnier ở Paris.' },
  { id: 'baotang', name: 'Bảo tàng Lịch sử Quốc gia', x: 242, y: 167, w: 6, h: 5, draw: 'baotang',
    info: 'Công trình mái vòm bát giác, lưu giữ hàng vạn hiện vật từ thời tiền sử.' },
  { id: 'nhatho', name: 'Nhà Thờ Lớn', x: 194, y: 145, w: 5, h: 6, draw: 'nhatho',
    info: 'Nhà thờ chính tòa Thánh Giuse (1886), phong cách Gothic với hai tháp chuông vuông.' },
  { id: 'hoalo', name: 'Nhà tù Hỏa Lò', x: 194, y: 172, w: 6, h: 5, draw: 'hoalo', interior: 'prison',
    info: 'Maison Centrale - di tích nhà tù do Pháp xây năm 1896. Ban đêm nghe nói có nhiều oan hồn.' },
  { id: 'ganoi', name: 'Ga Hà Nội', x: 175, y: 182, w: 10, h: 6, draw: 'ganoi', interior: 'trainstation', station: 'Ga Hà Nội',
    info: 'Ga Hàng Cỏ, đầu mối đường sắt Bắc - Nam. Tàu SE xuất phát từ đây.' },
  { id: 'galongbien', name: 'Ga Long Biên', x: 217, y: 115, w: 6, h: 4, draw: 'smallstation', interior: 'trainstation', station: 'Ga Long Biên',
    info: 'Nhà ga nhỏ trên cao, ngay đầu cầu Long Biên.' },
  { id: 'gagialam', name: 'Ga Gia Lâm', x: 302, y: 115, w: 8, h: 4, draw: 'smallstation', interior: 'trainstation', station: 'Ga Gia Lâm',
    info: 'Ga Gia Lâm phía Đông sông Hồng.' },
  { id: 'lang', name: 'Lăng Chủ tịch Hồ Chí Minh', x: 145, y: 100, w: 8, h: 7, draw: 'lang',
    info: 'Lăng Bác bên quảng trường Ba Đình, nơi Bác đọc Tuyên ngôn Độc lập 2/9/1945.' },
  { id: 'doanmon', name: 'Hoàng thành Thăng Long - Đoan Môn', x: 167, y: 114, w: 8, h: 5, draw: 'doanmon',
    info: 'Đoan Môn - cổng chính vào cấm thành, di sản văn hóa thế giới UNESCO.' },
  { id: 'cotco', name: 'Cột cờ Hà Nội', x: 177, y: 124, w: 3, h: 4, draw: 'cotco',
    info: 'Kỳ Đài thành Hà Nội xây năm 1812 thời Gia Long.' },
  { id: 'motcot', name: 'Chùa Một Cột', x: 140, y: 108, w: 2, h: 2, draw: 'motcot', inWater: true,
    info: 'Chùa Diên Hựu, dựng năm 1049 trên một cột đá giữa hồ, hình bông sen.' },
  { id: 'vanmieu', name: 'Văn Miếu - Quốc Tử Giám', x: 156, y: 150, w: 7, h: 6, draw: 'vanmieu',
    info: 'Trường đại học đầu tiên của Việt Nam (1076). Khuê Văn Các là biểu tượng Hà Nội.' },
  { id: 'hangdau', name: 'Bốt nước Hàng Đậu', x: 196, y: 98, w: 3, h: 3, draw: 'botnuoc',
    info: 'Tháp nước cổ hình trụ xây năm 1894, ở đầu phố Hàng Đậu.' },
  { id: 'home', name: 'Nhà Ông Ba - Phố Hàng Mã', x: 204, y: 104, w: 4, h: 4, draw: 'home', interior: 'home',
    info: 'Tiệm vàng mã của ông nội bạn - một thầy pháp có tiếng phố cổ.' },
  { id: 'tranquoc', name: 'Chùa Trấn Quốc', x: 170, y: 69, w: 4, h: 4, draw: 'tranquoc', interior: 'temple',
    info: 'Ngôi chùa cổ nhất Thăng Long (hơn 1500 năm), bảo tháp 11 tầng bên hồ Tây.' },
  { id: 'lotte', name: 'Lotte Center Hà Nội', x: 122, y: 113, w: 6, h: 14, draw: 'lotte', light: '#9cd0ff',
    info: 'Tòa tháp 65 tầng ở Liễu Giai - Đào Tấn, đài quan sát nhìn toàn cảnh thủ đô.' },
  { id: 'metropolis', name: 'Vinhomes Metropolis', x: 130, y: 118, w: 7, h: 9, draw: 'metropolis', interior: 'mall', mallName: 'Vincom Metropolis',
    info: 'Tổ hợp căn hộ và trung tâm thương mại cao cấp ở 29 Liễu Giai.' },
  { id: 'vincom_ncth', name: 'Vincom Nguyễn Chí Thanh', x: 108, y: 145, w: 7, h: 6, draw: 'vincom', interior: 'mall', mallName: 'Vincom Nguyễn Chí Thanh',
    info: 'Trung tâm thương mại 54A Nguyễn Chí Thanh.' },
  { id: 'vincom_tdh', name: 'Vincom Trần Duy Hưng', x: 93, y: 160, w: 7, h: 6, draw: 'vincom', interior: 'mall', mallName: 'Vincom Trần Duy Hưng',
    info: 'Vincom Center Trần Duy Hưng, Cầu Giấy.' },
  { id: 'vincom_pnt', name: 'Vincom Phạm Ngọc Thạch', x: 152, y: 176, w: 7, h: 6, draw: 'vincom', interior: 'mall', mallName: 'Vincom Phạm Ngọc Thạch',
    info: 'Vincom Center Phạm Ngọc Thạch, Đống Đa.' },
  { id: 'vincom_bt', name: 'Vincom Bà Triệu', x: 209, y: 184, w: 8, h: 7, draw: 'vincom', interior: 'mall', mallName: 'Vincom Bà Triệu',
    info: 'Vincom Center Bà Triệu - trung tâm thương mại đầu tiên của Vincom (2004).' },
  { id: 'keangnam', name: 'Keangnam Landmark 72', x: 60, y: 166, w: 6, h: 12, draw: 'keangnam', light: '#a8d8ff',
    info: 'Tòa nhà 72 tầng trên đại lộ Phạm Hùng.' },
  { id: 'royal', name: 'Royal City', x: 128, y: 190, w: 10, h: 7, draw: 'royal', interior: 'mall', mallName: 'Vincom Mega Mall Royal City',
    info: 'Khu đô thị 72A Nguyễn Trãi với trung tâm thương mại ngầm lớn nhất Việt Nam.' },
  { id: 'times', name: 'Times City', x: 232, y: 213, w: 10, h: 8, draw: 'times', interior: 'mall', mallName: 'Vincom Mega Mall Times City',
    info: 'Khu đô thị 458 Minh Khai, có thủy cung và nhạc nước.' },
  { id: 'bachmai', name: 'Bệnh viện Bạch Mai', x: 190, y: 213, w: 10, h: 6, draw: 'bachmai', interior: 'hospital',
    info: 'Bệnh viện đa khoa hàng đầu miền Bắc. Trước cổng số 1 là đài phun nước hoa sen.' },
  { id: 'bachkhoa', name: 'Đại học Bách Khoa Hà Nội', x: 204, y: 198, w: 10, h: 7, draw: 'bachkhoa',
    info: 'ĐH Bách Khoa Hà Nội (1956) - nhà C1 với những hàng phượng đỏ rực mùa hè.' },
  { id: 'nuocngam', name: 'Bến xe Nước Ngầm', x: 175, y: 282, w: 10, h: 6, draw: 'benxe',
    info: 'Bến xe khách phía Nam Hà Nội trên đường Giải Phóng.' },
  { id: 'tttmlb', name: 'TTTM Long Biên', x: 318, y: 150, w: 10, h: 7, draw: 'vincom', interior: 'mall', mallName: 'TTTM Long Biên',
    info: 'Trung tâm thương mại lớn phía Đông sông Hồng.' }
];

// ===== Metro (tuyến trên cao) =====
G.METRO = [
  {
    id: 'm2a', name: 'Metro 2A Cát Linh - Hà Đông', short: '2A', color: '#4fb05a', color2: '#e8d24a',
    speed: 420, dwell: 1.0, headway: 6, first: 330, last: 1350,
    path: [[152, 140, 'Cát Linh'], [149, 148, 'La Thành'], [145, 158, 'Thái Hà'], [142, 166, 'Láng'], [138, 176],
      [134, 180, 'Thượng Đình'], [122, 192, 'Vành Đai 3'], [108, 206, 'Phùng Khoang'], [94, 220, 'Văn Quán'],
      [80, 234, 'Hà Đông'], [64, 250, 'La Khê'], [48, 266, 'Văn Khê'], [32, 282, 'Yên Nghĩa']]
  },
  {
    id: 'm3', name: 'Metro 3 Nhổn - Cầu Giấy', short: '3', color: '#d8443a', color2: '#ffffff',
    speed: 420, dwell: 1.0, headway: 8, first: 330, last: 1350,
    path: [[4, 136, 'Nhổn'], [14, 136, 'Cầu Diễn'], [28, 136, 'Lê Đức Thọ'], [46, 136, 'ĐH Quốc Gia'],
      [64, 136, 'Chùa Hà'], [80, 136, 'Cầu Giấy']]
  }
];

// ===== Xe buýt HanoBus =====
G.BUS = [
  { id: 'b09', name: 'Tuyến 09: Bờ Hồ - ĐH Quốc Gia', short: '09', speed: 280, dwell: 0.6, headway: 9, first: 300, last: 1320,
    path: [[214, 135, 'Bờ Hồ'], [202, 136], [173, 136, 'Lê Duẩn'], [155, 136, 'Hùng Vương'], [118, 136, 'Liễu Giai'],
      [86, 136, 'Cầu Giấy'], [42, 136, 'ĐH Quốc Gia']] },
  { id: 'b32', name: 'Tuyến 32: BX Nước Ngầm - Cầu Giấy', short: '32', speed: 300, dwell: 0.6, headway: 10, first: 300, last: 1320,
    path: [[172, 288, 'BX Nước Ngầm'], [172, 262, 'Linh Đàm'], [172, 222, 'Bạch Mai'], [172, 197, 'Đại Cồ Việt'],
      [172, 182, 'Ga Hà Nội'], [172, 136], [155, 136], [118, 136, 'Liễu Giai'], [86, 136, 'Cầu Giấy'], [86, 150],
      [91, 168, 'Vincom Trần Duy Hưng'], [98, 208, 'Trần Duy Hưng']] },
  { id: 'b18', name: 'Tuyến 18: Bưu Điện - Times City - Long Biên (vòng)', short: '18', speed: 300, dwell: 0.6, headway: 11, first: 300, last: 1320, loop: true,
    path: [[226, 150, 'Bưu điện Hà Nội'], [226, 170], [226, 182, 'Trần Hưng Đạo'], [226, 196, 'Bách Khoa'], [226, 210],
      [236, 210, 'Times City'], [256, 210], [300, 210, 'Vĩnh Tuy'], [300, 180, 'Long Biên Nam'], [300, 136, 'Nguyễn Văn Cừ'],
      [260, 136], [226, 136]] },
  { id: 'b02', name: 'Tuyến 02: BX Yên Nghĩa - Bờ Hồ', short: '02', speed: 300, dwell: 0.6, headway: 10, first: 300, last: 1320,
    path: [[34, 280, 'BX Yên Nghĩa'], [80, 234, 'Hà Đông'], [122, 192, 'Vành Đai 3'], [136, 178, 'Ngã Tư Sở'], [138, 176],
      [152, 137, 'Kim Liên'], [173, 136], [202, 136], [212, 135, 'Hàm Cá Mập']] }
];

// ===== Tàu hỏa =====
G.TRAINS = {
  id: 'se', name: 'Đường sắt Bắc - Nam', speed: 360, dwell: 3, headway: 75, first: 360, last: 1350,
  names: ['SE1', 'SE3', 'SE5', 'SE7', 'SE19', 'SE9', 'SE11', 'SE21'],
  path: [[187, 186, 'Ga Hà Nội'], [187, 150], [190, 140], [196, 130], [204, 124], [214, 121], [221, 121, 'Ga Long Biên'],
    [232, 121], [300, 121], [306, 121, 'Ga Gia Lâm']]
};

// ===== Quận =====
G.DISTRICTS = [
  ['Tây Hồ', 150, 40], ['Ba Đình', 160, 110], ['Hoàn Kiếm', 214, 140], ['Đống Đa', 145, 165], ['Cầu Giấy', 85, 125],
  ['Bắc Từ Liêm', 25, 40], ['Nam Từ Liêm', 25, 170], ['Thanh Xuân', 110, 215], ['Hai Bà Trưng', 225, 205],
  ['Hoàng Mai', 185, 270], ['Hà Đông', 45, 275], ['Tây Hồ', 230, 60]
];

// ===== Vật phẩm =====
G.ITEMS = {
  banhmi: { name: 'Bánh mì pate', hp: 25, desc: 'Hồi 25 máu' },
  pho: { name: 'Phở bò', hp: 100, desc: 'Hồi đầy máu' },
  tradam: { name: 'Trà đá', hp: 10, desc: 'Hồi 10 máu' },
  nuoc: { name: 'Nước tăng lực', mp: 40, desc: 'Hồi 40 linh lực' },
  mitom: { name: 'Mì tôm', hp: 35, desc: 'Hồi 35 máu' },
  gaomuoi: { name: 'Gạo muối', desc: 'Rắc vòng gạo muối trừ tà [L]' },
  nhang: { name: 'Bó nhang', mp: 100, desc: 'Hồi đầy linh lực' },
  banh: { name: 'Bánh cốm', hp: 20, desc: 'Hồi 20 máu' },
  sua: { name: 'Sữa chua', hp: 15, mp: 10, desc: 'Hồi 15 máu, 10 linh lực' }
};

// Hàng hóa siêu thị WinMart theo khu
G.MART_SECTIONS = [
  { name: 'RAU CỦ', color: '#5aa03a', items: [['Rau muống', 12000], ['Cà chua', 18000], ['Bắp cải', 15000]] },
  { name: 'MÌ GÓI', color: '#d8a030', items: [['mitom', 6000]] },
  { name: 'NƯỚC GIẢI KHÁT', color: '#3a7ad8', items: [['nuoc', 12000], ['Nước suối', 6000]] },
  { name: 'GẠO - MUỐI', color: '#e8e0c8', items: [['gaomuoi', 15000]] },
  { name: 'BÁNH KẸO', color: '#d85a8a', items: [['banh', 20000], ['Kẹo lạc', 15000]] },
  { name: 'SỮA', color: '#f0f0ff', items: [['sua', 8000]] },
  { name: 'GIA DỤNG', color: '#8a6ad8', items: [['Chổi', 35000], ['Xà phòng', 25000]] },
  { name: 'HƯƠNG - VÀNG MÃ', color: '#c83a2a', items: [['nhang', 10000]] }
];

// ===== Vụ án (nhiệm vụ chính) =====
G.QUESTS = [
  { id: 'c1', title: 'Tiếng khóc bên Hồ Gươm', where: 'Bờ Đông Hồ Gươm, gần Tháp Bút',
    desc: 'Người bán nước chè kể đêm nào cũng nghe tiếng khóc gần Tháp Bút. Hãy đến đó sau 19:00.',
    target: { type: 'world', x: 222, y: 150, r: 9 }, night: true, spawn: [['aotrang', 3], ['matroi', 2]], reward: 200000 },
  { id: 'c2', title: 'Suất chiếu nửa đêm', where: 'Rạp chiếu phim - Vincom Bà Triệu',
    desc: 'Khán giả suất chiếu muộn ở Vincom Bà Triệu bỏ chạy giữa phim. Mua vé, vào phòng chiếu sau 21:00 và ngồi xem.',
    target: { type: 'interior', kind: 'theater', mall: 'Vincom Bà Triệu' }, after: 21 * 60, spawn: [['boss_rap', 1], ['maxo', 3]], reward: 300000, mapX: 213, mapY: 187 },
  { id: 'c3', title: 'Bóng trắng ga Cát Linh', where: 'Ga Metro Cát Linh (Tuyến 2A)',
    desc: 'Nhân viên ca tối thấy bóng áo trắng đứng mãi ở sân ga Cát Linh. Đến ga sau 20:00, trước khi ga đóng cửa.',
    target: { type: 'interior', kind: 'metro', station: 'Cát Linh' }, after: 20 * 60, spawn: [['boss_ga', 1], ['aotrang', 2]], reward: 300000, mapX: 152, mapY: 140 },
  { id: 'c4', title: 'Ma da Hồ Tây', where: 'Bán đảo Chùa Trấn Quốc',
    desc: 'Sương mù dày đặc bất thường quanh Chùa Trấn Quốc. Ngư dân nói có thứ gì đó dưới nước kéo chân người.',
    target: { type: 'world', x: 171, y: 76, r: 10 }, night: true, spawn: [['boss_thuyquai', 1], ['mada', 4]], reward: 500000 },
  { id: 'c5', title: 'Hồn ma đường tàu', where: 'Phố Cà phê Đường tàu',
    desc: 'Khách du lịch chụp được bóng người đứng giữa đường ray lúc nửa đêm. Đến phố đường tàu sau 19:00.',
    target: { type: 'world', x: 187, y: 160, r: 9 }, night: true, spawn: [['boss_duongtau', 1], ['nhaptrang', 2]], reward: 400000 },
  { id: 'c6', title: 'Tầng hầm Bạch Mai', where: 'Bệnh viện Bạch Mai - tầng hầm',
    desc: 'Bảo vệ ca đêm nghe tiếng xe đẩy lăn trong tầng hầm bỏ hoang. Vào bệnh viện ban đêm, xuống tầng hầm.',
    target: { type: 'interior', kind: 'hospital_b' }, night: true, spawn: [['boss_benhvien', 1], ['maxo', 4]], reward: 500000, mapX: 195, mapY: 219 },
  { id: 'c7', title: 'Cầu Long Biên đêm sương', where: 'Giữa cầu Long Biên',
    desc: 'Những đốm lửa ma trơi lơ lửng trên cầu sắt trăm tuổi. Đi bộ ra giữa cầu vào ban đêm.',
    target: { type: 'world', x: 270, y: 121, r: 9 }, night: true, spawn: [['boss_malai', 1], ['malai', 3], ['matroi', 4]], reward: 500000 },
  { id: 'c8', title: 'Oan hồn Hỏa Lò', where: 'Nhà tù Hỏa Lò',
    desc: 'Âm khí cả thành phố đều quy về Hỏa Lò. Đây là trận cuối cùng. Vào Hỏa Lò ban đêm.',
    target: { type: 'interior', kind: 'prison' }, night: true, spawn: [['boss_hoalo', 1], ['nhaptrang', 3], ['aotrang', 2]], reward: 1000000, mapX: 197, mapY: 177 }
];

G.NPC_LINES = [
  'Trà đá không cháu ơi? Năm nghìn một cốc thôi.',
  'Nghe nói đêm qua có người thấy bóng trắng ở Hồ Gươm...',
  'Tối nay Hồ Tây sương mù lạ lắm, đừng ra bờ hồ một mình.',
  'Metro 2A đông lắm giờ tan tầm, đi sớm cho thoáng.',
  'Xe buýt 09 đi Cầu Giấy, vẫy tay là xe dừng nhé.',
  'Phở ở phố cổ là nhất, ăn bát chín nhé!',
  'Ông Ba Hàng Mã à? Thầy giỏi lắm, cả phố ai cũng biết.',
  'Tàu SE chạy qua phố cà phê đường tàu, người ta phải hạ rào chắn đấy.',
  'Cháu đi đâu đấy? Trời sắp tối rồi, về sớm đi.',
  'Đi xem phim ở Vincom không? Suất khuya dạo này có chuyện...',
  'Ra Bách Khoa ngắm phượng đỏ đi, đẹp lắm.',
  'Tầng hầm Bạch Mai ấy à... bảo vệ còn không dám xuống.',
  'Hỏa Lò về đêm lạnh lắm, ai đi qua cũng rùng mình.',
  'Cầu Long Biên trăm tuổi rồi, đi bộ ra giữa cầu ngắm sông Hồng đi.',
  'Mua gạo muối ở WinMart mà rắc, ma quỷ sợ lắm.',
  'Bánh mì nóng giòn đây! Hai mươi nghìn một ổ!'
];

G.STALLS = [
  { kind: 'pho', name: 'Phở gánh', menu: [['pho', 50000]] },
  { kind: 'buncha', name: 'Bún chả', menu: [['pho', 45000]], label: 'Bún chả' },
  { kind: 'tradam', name: 'Trà đá vỉa hè', menu: [['tradam', 5000]] },
  { kind: 'banhmi', name: 'Bánh mì', menu: [['banhmi', 20000]] }
];

G.FILMS = [
  { name: 'Thầy Trừ Tà Quận Ba Đình', genre: 'Kinh dị', price: 90000 },
  { name: 'Đêm Trăng Hồ Gươm', genre: 'Tình cảm', price: 80000 },
  { name: 'Siêu Nhân Xe Ôm', genre: 'Hài hước', price: 75000 }
];
