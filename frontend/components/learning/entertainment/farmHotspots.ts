export interface FarmHotspot {
  id: string;
  name: string;
  category: string;
  /** Tọa độ đa giác theo phần trăm (0..100) của ảnh 16:9: "x1,y1 x2,y2 ..." */
  points: string;
  /** Tâm hiển thị nhãn khi hover (tính theo % 0..100) */
  labelPos: { x: number; y: number };
}

export const FARM_HOTSPOTS: FarmHotspot[] = [
  {
    id: 'farmhouse',
    name: 'Nhà gỗ chính',
    category: 'Công trình chính',
    points: '54,23 64,10 77,17 75,38 62,43 54,34',
    labelPos: { x: 65, y: 18 },
  },
  {
    id: 'red-barn',
    name: 'Kho đỏ',
    category: 'Kho & Chuồng trại',
    points: '37,20 43,12 52,18 51,29 41,32 37,27',
    labelPos: { x: 44, y: 18 },
  },
  {
    id: 'orchard',
    name: 'Khu cây ăn quả & Tổ ong',
    category: 'Vườn cây',
    points: '77,4 99,2 99,33 82,36 77,19',
    labelPos: { x: 89, y: 15 },
  },
  {
    id: 'carrot-bed',
    name: 'Luống cà rốt',
    category: 'Trồng trọt',
    points: '20,44 33,36 42,42 29,51',
    labelPos: { x: 31, y: 43 },
  },
  {
    id: 'cabbage-bed',
    name: 'Luống bắp cải',
    category: 'Trồng trọt',
    points: '29,52 42,44 50,49 38,59',
    labelPos: { x: 39, y: 51 },
  },
  {
    id: 'wheat-bed',
    name: 'Luống lúa mì',
    category: 'Trồng trọt',
    points: '45,60 57,51 66,57 54,67',
    labelPos: { x: 55, y: 59 },
  },
  {
    id: 'tomato-bed',
    name: 'Luống cà chua',
    category: 'Trồng trọt',
    points: '54,67 66,58 74,64 62,74',
    labelPos: { x: 64, y: 66 },
  },
  {
    id: 'berry-bed',
    name: 'Luống dâu rừng',
    category: 'Trồng trọt',
    points: '57,45 73,44 79,52 63,53',
    labelPos: { x: 68, y: 48 },
  },
  {
    id: 'chicken-coop',
    name: 'Chuồng gà',
    category: 'Chăn nuôi',
    points: '4,56 15,43 27,54 15,69',
    labelPos: { x: 15, y: 54 },
  },
  {
    id: 'sheep-pasture',
    name: 'Bãi cừu',
    category: 'Chăn nuôi',
    points: '83,64 98,55 99,79 84,84',
    labelPos: { x: 91, y: 70 },
  },
  {
    id: 'brick-oven',
    name: 'Lò nướng gạch',
    category: 'Chế biến',
    points: '79,34 86,34 86,47 79,47',
    labelPos: { x: 82, y: 38 },
  },
  {
    id: 'waterwheel',
    name: 'Bánh xe nước',
    category: 'Thủy lợi',
    points: '84,41 92,38 92,56 84,56',
    labelPos: { x: 88, y: 46 },
  },
  {
    id: 'produce-cart',
    name: 'Xe kéo gỗ nông sản',
    category: 'Vận chuyển',
    points: '18,68 29,65 30,78 19,80',
    labelPos: { x: 24, y: 72 },
  },
  {
    id: 'duck-pond',
    name: 'Ao vịt & Lau sậy',
    category: 'Cảnh quan',
    points: '41,80 56,77 65,86 58,95 42,93',
    labelPos: { x: 53, y: 86 },
  },
];
