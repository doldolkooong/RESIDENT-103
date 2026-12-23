import type { Evidence, GameState, LocationId } from '@/types/game';

type Location = GameState['location'];

export const CH00_LOCATIONS: Partial<Record<LocationId, Location>> = {
  L01: {
    id: 'L01',
    name: '204호 거실',
    background_asset_id: 'bg/l01_normal',
  },
  L02: {
    id: 'L02',
    name: '204호 현관',
    background_asset_id: 'bg/l02_normal',
  },
  L03: {
    id: 'L03',
    name: '2층 복도·게시판',
    background_asset_id: 'bg/l03_normal',
  },
};

export const CH00_CONNECTIONS: Partial<Record<LocationId, LocationId[]>> = {
  L01: ['L02'],
  L02: ['L01', 'L03'],
  L03: ['L02'],
};

type EvidenceDefinition = Pick<Evidence, 'evidence_id' | 'title' | 'kind' | 'image_asset_id'> & {
  location_id: LocationId;
};

export const CH00_EVIDENCE: Record<string, EvidenceDefinition> = {
  E01: {
    evidence_id: 'E01',
    title: '임대차계약서',
    kind: 'required',
    image_asset_id: 'evidence/e01',
    location_id: 'L01',
  },
  E02: {
    evidence_id: 'E02',
    title: '최초 생활 수칙',
    kind: 'required',
    image_asset_id: 'evidence/e02',
    location_id: 'L02',
  },
  E03: {
    evidence_id: 'E03',
    title: '205호 우편물',
    kind: 'branch',
    image_asset_id: 'evidence/e03',
    location_id: 'L02',
  },
  E04: {
    evidence_id: 'E04',
    title: '최초 입주민 명단',
    kind: 'required',
    image_asset_id: 'evidence/e04',
    location_id: 'L03',
  },
  E06: {
    evidence_id: 'E06',
    title: '205호 표찰 기록',
    kind: 'branch',
    image_asset_id: 'evidence/e06',
    location_id: 'L03',
  },
};

export const CH00_REQUIRED_EVIDENCE = ['E01', 'E02', 'E04'] as const;

export const CH00_REQUIRED_EVENTS = ['P01', 'P02', 'P03', 'P04'] as const;
