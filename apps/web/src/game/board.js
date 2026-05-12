export const GROUP_CONFIG = {
  brown: { label: 'قهوه‌ای', houseCost: 50, rentTable: [2, 10, 30, 90, 250] },
  lightBlue: { label: 'آبی روشن', houseCost: 50, rentTable: [6, 30, 90, 270, 550] },
  pink: { label: 'صورتی', houseCost: 100, rentTable: [10, 50, 150, 450, 750] },
  orange: { label: 'نارنجی', houseCost: 100, rentTable: [14, 70, 200, 550, 950] },
  red: { label: 'قرمز', houseCost: 150, rentTable: [18, 90, 250, 700, 1050] },
  yellow: { label: 'زرد', houseCost: 150, rentTable: [22, 110, 330, 800, 1150] },
  green: { label: 'سبز', houseCost: 200, rentTable: [26, 130, 390, 900, 1275] },
  darkBlue: { label: 'آبی تیره', houseCost: 200, rentTable: [35, 175, 500, 1100, 1500] },
};

const propertyTile = (name, group, price) => ({
  type: 'property',
  name,
  price,
  group,
  groupLabel: GROUP_CONFIG[group].label,
  houseCost: GROUP_CONFIG[group].houseCost,
  houseProfit: GROUP_CONFIG[group].houseCost,
  hotelProfit: GROUP_CONFIG[group].houseCost * 4,
  rentTable: GROUP_CONFIG[group].rentTable,
  styleKey: group,
});

const railroadTile = (name) => ({
  type: 'railroad',
  name,
  price: 200,
  group: 'railroad',
  groupLabel: 'ایستگاه راه‌آهن',
  styleKey: 'railroad',
  rentTable: [25, 50, 100, 200],
  iconKey: 'train',
  watermarkKey: 'train',
});

const utilityTile = (name, iconKey) => ({
  type: 'utility',
  name,
  price: 150,
  group: 'utility',
  groupLabel: 'خدمات شهری',
  styleKey: 'utility',
  iconKey,
  watermarkKey: iconKey,
});

const specialTile = (type, name, styleKey, iconKey, extra = {}) => ({
  type,
  name,
  styleKey,
  iconKey,
  ...extra,
});

export const boardData = [
  specialTile('go', 'شروع', 'go', 'play', { groupLabel: 'شروع', reward: 200 }),
  propertyTile('مدیترانه', 'brown', 60),
  specialTile('chest', 'صندوق\nاعلانات', 'chest', 'gift', { groupLabel: 'صندوق' }),
  propertyTile('بالتیک', 'brown', 60),
  specialTile('bonus', 'سود\nسهام', 'bonus', 'coins', { bonusAmount: 200, groupLabel: 'پاداش' }),
  railroadTile('ایستگاه\nردینگ'),
  propertyTile('اورینتال', 'lightBlue', 100),
  specialTile('chance', 'شانس', 'chance', 'question', { groupLabel: 'شانس' }),
  propertyTile('ورمونت', 'lightBlue', 100),
  propertyTile('کانتیکت', 'lightBlue', 120),
  specialTile('jail', 'زندان', 'jail', 'lock', { groupLabel: 'فقط بازدید' }),
  propertyTile('سنت\nچارلز', 'pink', 140),
  utilityTile('شرکت\nبرق', 'lightbulb'),
  propertyTile('استیتس', 'pink', 140),
  propertyTile('ویرجینیا', 'pink', 160),
  railroadTile('ایستگاه\nپنسیلوانیا'),
  propertyTile('سنت\nجیمز', 'orange', 180),
  specialTile('chest', 'صندوق\nاعلانات', 'chest', 'gift', { groupLabel: 'صندوق' }),
  propertyTile('تنسی', 'orange', 180),
  propertyTile('نیویورک', 'orange', 200),
  specialTile('freeParking', 'پارکینگ', 'parking', 'car', { groupLabel: 'پارکینگ' }),
  propertyTile('کنتاکی', 'red', 220),
  specialTile('chance', 'شانس', 'chance', 'question', { groupLabel: 'شانس' }),
  propertyTile('ایندیانا', 'red', 220),
  propertyTile('ایلینوی', 'red', 240),
  railroadTile('ایستگاه\nبی اند او'),
  propertyTile('آتلانتیک', 'yellow', 260),
  propertyTile('ونتنور', 'yellow', 260),
  utilityTile('سازمان\nآب', 'water'),
  propertyTile('ماروین', 'yellow', 280),
  specialTile('goToJail', 'برو به\nزندان', 'goToJail', 'gavel', { groupLabel: 'برو به زندان' }),
  propertyTile('پاسیفیک', 'green', 300),
  propertyTile('کارولینای\nشمالی', 'green', 300),
  specialTile('chest', 'صندوق\nاعلانات', 'chest', 'gift', { groupLabel: 'صندوق' }),
  propertyTile('پنسلوانیا', 'green', 320),
  railroadTile('ایستگاه\nشورت‌لاین'),
  specialTile('chance', 'شانس', 'chance', 'question', { groupLabel: 'شانس' }),
  propertyTile('پارک\nپلیس', 'darkBlue', 350),
  specialTile('tax', 'مالیات\nبر درآمد', 'tax', 'coins', { taxAmount: 100, groupLabel: 'مالیات' }),
  propertyTile('بوردواک', 'darkBlue', 400),
];

export const boardLength = boardData.length;

export const PURCHASEABLE_TYPES = new Set(['property', 'railroad', 'utility']);

export const formatMoney = (amount) => `$${amount}`;

export const getTilePosition = (index) => {
  if (index >= 0 && index <= 10) return { col: 11 - index, row: 11 };
  if (index >= 11 && index <= 19) return { col: 1, row: 11 - (index - 10) };
  if (index >= 20 && index <= 30) return { col: 1 + (index - 20), row: 1 };
  if (index >= 31 && index <= 39) return { col: 11, row: 1 + (index - 30) };
  return { col: 1, row: 1 };
};

export const getTileSide = (index) => {
  if (index >= 0 && index <= 10) return 'bottom';
  if (index >= 11 && index <= 19) return 'left';
  if (index >= 20 && index <= 30) return 'top';
  return 'right';
};

export const getGroupTileIndexes = (group) =>
  boardData.reduce((indexes, tile, index) => {
    if (tile.group === group) indexes.push(index);
    return indexes;
  }, []);

export const getRailroadIndexes = () => getGroupTileIndexes('railroad');
export const getUtilityIndexes = () => getGroupTileIndexes('utility');
