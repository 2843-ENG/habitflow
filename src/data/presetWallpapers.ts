export interface PresetWallpaper {
  id: string;
  name: string;
  category: string;
  url: string;
  thumbnailUrl?: string;
  description?: string;
}

export const PRESET_WALLPAPERS: PresetWallpaper[] = [
  {
    id: 'wp-reading-1',
    name: '不插电书香',
    category: '阅读与学习',
    url: 'https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&w=1200&q=80',
    description: '静谧翻阅纸质书籍与复古台灯',
  },
  {
    id: 'wp-reading-2',
    name: '阳光书房',
    category: '阅读与学习',
    url: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=1200&q=80',
    description: '温暖午后靠窗书桌与开卷',
  },
  {
    id: 'wp-nature-1',
    name: '晨曦森林',
    category: '自然与远方',
    url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1200&q=80',
    description: '穿透林间薄雾的清晨第一缕晨光',
  },
  {
    id: 'wp-nature-2',
    name: '高山湖泊',
    category: '自然与远方',
    url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80',
    description: '蔚蓝透彻的高山湖面与连绵群山',
  },
  {
    id: 'wp-coffee-1',
    name: '静谧咖啡',
    category: '日常与心流',
    url: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1200&q=80',
    description: '香醇咖啡与极简心流角落',
  },
  {
    id: 'wp-sunset-1',
    name: '落日晚霞',
    category: '天空与色彩',
    url: 'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?auto=format&fit=crop&w=1200&q=80',
    description: '温柔交织的粉橙色晚霞天际线',
  },
  {
    id: 'wp-fitness-1',
    name: '晨跑曙光',
    category: '运动与健康',
    url: 'https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=1200&q=80',
    description: '充满活力的跑步跑道与晨曦',
  },
  {
    id: 'wp-space-1',
    name: '璀璨星空',
    category: '天空与色彩',
    url: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=1200&q=80',
    description: '浩瀚深邃的银河与点点繁星',
  },
  {
    id: 'wp-art-1',
    name: '极简柔调',
    category: '艺术与渐变',
    url: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=1200&q=80',
    description: '梦幻柔美的多色渐变色彩光晕',
  },
  {
    id: 'wp-tea-1',
    name: '禅意竹韵',
    category: '日常与心流',
    url: 'https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?auto=format&fit=crop&w=1200&q=80',
    description: '翠绿清宁的竹林与东方禅意',
  },
];
