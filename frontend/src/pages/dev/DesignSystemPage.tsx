import { useState } from 'react';

import {
  GameButton,
  GameInput,
  GamePanel,
  GameModal,
  GameTooltip,
  GameLoader,
} from '@/components/ui';

export function DesignSystemPage() {
  const [name, setName] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <main className="r103-design-preview">
      <header>
        <p className="r103-design-caption">RESIDENT-103 / DESIGN SYSTEM V1.0</p>

        <h1 className="r103-design-title">입주민 여러분께 안내드립니다</h1>

        <p>공통 게임 UI 컴포넌트</p>
      </header>

      <GamePanel heading="01. 버튼">
        <div className="r103-design-row">
          <GameButton variant="primary">새 게임</GameButton>

          <GameButton>이어하기</GameButton>

          <GameButton variant="danger">연락 종료</GameButton>

          <GameButton variant="ghost">돌아가기</GameButton>

          <GameButton disabled>접근 불가</GameButton>

          <GameButton loading>저장 중</GameButton>
        </div>
      </GamePanel>

      <GamePanel heading="02. 입력">
        <GameInput
          label="입주민 이름"
          placeholder="204호 입주민"
          value={name}
          maxLength={20}
          onChange={(event) => setName(event.target.value)}
          hint="가상의 입주민 이름을 입력하십시오."
        />

        <GameInput label="입력 오류 예시" error="입주민 이름을 확인해 주세요." />
      </GamePanel>

      <GamePanel heading="03. 모달 및 툴팁">
        <div className="r103-design-row">
          <GameButton variant="primary" onClick={() => setModalOpen(true)}>
            모달 열기
          </GameButton>

          <GameTooltip content="R 키로 인물 관계도를 엽니다.">
            <GameButton>관계도 [R]</GameButton>
          </GameTooltip>
        </div>
      </GamePanel>

      <GamePanel heading="04. 로딩">
        <GameLoader message="공간을 불러오는 중..." />
      </GamePanel>

      <GameModal
        open={modalOpen}
        title="현관문을 여시겠습니까?"
        onClose={() => setModalOpen(false)}
      >
        <p>문 밖에 누군가 서 있습니다.</p>

        <div className="r103-design-row">
          <GameButton variant="primary" onClick={() => setModalOpen(false)}>
            확인
          </GameButton>

          <GameButton onClick={() => setModalOpen(false)}>취소</GameButton>
        </div>
      </GameModal>
    </main>
  );
}
