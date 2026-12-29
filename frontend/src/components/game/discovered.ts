import type { NpcId, LocationId } from '@/types/game';

// UI에서 실제로 만난 인물과 방문했거나 이동 가능한 위치에만 사용한다.
export const npcNames: Record<NpcId, string> = {
  NPC01: '최정숙',
  NPC02: '박도현',
  NPC03: '이서윤',
  NPC04: '한유진',
  NPC05: '김명철',
};

export const locations: Record<LocationId, string> = {
  L01: '204호 거실',
  L02: '204호 현관',
  L03: '공동 복도·게시판',
  L04: '201호',
  L05: '202호',
  L06: '203호',
  L07: '205호 앞',
  L08: '비상계단',
  L09: '엘리베이터',
  L10: '관리사무소',
  L11: '지하 기록보관실',
  L12: '1층 공동현관·외부',
};
