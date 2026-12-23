import { ChevronLeft, UserRound, Signal, Wifi, BatteryFull, ArrowUpCircle } from 'lucide-react';

import '@/styles/cinematic-message.css';

interface MessageBubble {
  direction: 'incoming' | 'outgoing';
  text: string;
}

export interface CinematicMessageData {
  contact: string;
  context?: string;
  direction: MessageBubble['direction'];
  history?: readonly MessageBubble[];
}

interface CinematicMessageProps {
  message: CinematicMessageData;
  text: string;
  visibleText: string;
  hint: string;
}

export function CinematicMessage({ message, text, visibleText, hint }: CinematicMessageProps) {
  return (
    <section className="r103-phone-wrapper">
      <div className="r103-phone">
        <div className="r103-phone-notch" />

        <div className="r103-phone-status">
          <span>20:00</span>
          <div className="r103-phone-icons" aria-hidden="true">
            <Signal size={13} />
            <Wifi size={13} />
            <BatteryFull size={18} />
          </div>
        </div>

        <header className="r103-phone-header">
          <ChevronLeft size={22} aria-hidden="true" />

          <div className="r103-phone-avatar">
            <UserRound size={24} aria-hidden="true" />
          </div>

          <div>
            <strong>{message.contact}</strong>
            <p>문자 메시지</p>
          </div>
        </header>

        <div className="r103-phone-messages">
          {message.context && <p className="r103-phone-date">{message.context}</p>}

          {message.history?.map((item, index) => (
            <div key={index} className={`r103-phone-bubble r103-phone-bubble--${item.direction}`}>
              {item.text}
            </div>
          ))}

          <div className={`r103-phone-bubble r103-phone-bubble--${message.direction}`}>
            <span className="r103-sr-only">{text}</span>
            <span aria-hidden="true">{visibleText}</span>
          </div>
        </div>

        <div className="r103-phone-input" aria-hidden="true">
          <span>문자 메시지</span>
          <ArrowUpCircle size={24} />
        </div>

        <div className="r103-phone-home" />
      </div>

      <p className="r103-phone-hint">{hint}</p>
    </section>
  );
}
