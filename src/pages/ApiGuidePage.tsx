import React, { useEffect, useRef, useState } from 'react';
import {
  Key,
  ExternalLink,
  Copy,
  Check,
  ShieldCheck,
  Clock,
  HelpCircle,
  ChevronRight,
  ArrowLeft,
  ArrowUp,
  AlertCircle,
  Maximize2,
  X,
  BookOpen,
} from 'lucide-react';
import { SubPageLayout } from '../components/common/SubPageHeader';
import { navigateSpa } from '../components/common/SubContentNav';

/**
 * NEXON Open API 키 발급 방법 상세 페이지 (/api-guide)
 * - ApiGuideModal(키 등록 시 바로 보는 슬라이더 팝업)과 동일한 8단계·9장 이미지를 세로 스크롤형 문서로 구성
 * - 검색엔진 색인 및 큰 화면 열람 편의를 위해 단계별 상세 설명, 복사 버튼, 개발/서비스 단계 비교, FAQ를 함께 제공
 * - 상단 메인 네비게이션 메뉴에는 추가하지 않고 /guide 02번 섹션 및 ApiGuideModal 내부 링크로 연결
 */
export const ApiGuidePage: React.FC = () => {
  const topAnchorRef = useRef<HTMLDivElement>(null);
  const [copiedDesc, setCopiedDesc] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<{ src: string; alt: string } | null>(null);

  const descText = '메이플스토리 캐릭터의 보스 클리어 및 퀘스트 완료 현황을 확인하기 위한 스케줄러 서비스입니다.';
  const urlText = 'https://mchedule.com';

  useEffect(() => {
    document.title = 'NEXON Open API 키 발급 방법 - 메케줄(MapleSchedule)';
  }, []);

  useEffect(() => {
    if (!zoomedImage) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomedImage(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [zoomedImage]);

  const handleCopy = (text: string, type: 'desc' | 'url') => {
    navigator.clipboard.writeText(text).then(() => {
      if (type === 'desc') {
        setCopiedDesc(true);
        setTimeout(() => setCopiedDesc(false), 2000);
      } else {
        setCopiedUrl(true);
        setTimeout(() => setCopiedUrl(false), 2000);
      }
    }).catch(() => {});
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const scrollToTop = () => {
    topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const faqItems = [
    {
      q: 'API 키를 등록하면 제 넥슨 계정 비밀번호나 보안이 위험해지지 않나요?',
      a: '전혀 그렇지 않습니다. NEXON Open API 키는 게임 접속·아이템 거래·개인정보 변경 권한이 없는 읽기 전용 조회 키입니다. 또한 메케줄은 중앙 서버에 API 키를 저장하지 않고 사용자 본인의 브라우저(LocalStorage)에만 보관합니다.',
    },
    {
      q: '발급한 키를 메케줄에 등록했는데 보스·퀘스트 기록이 안 불러와져요.',
      a: '두 가지 경우가 흔합니다. 첫째, 키 앞뒤에 공백이 포함되었거나 일부 문자가 빠져 복사되었을 수 있으니 애플리케이션 상세 화면에서 다시 복사해 붙여넣어 보세요. 둘째, 오래 미접속한 캐릭터는 넥슨 API 서버에 색인되어 있지 않으므로 게임에 1회 접속 후 채널 이동이나 정상 로그아웃을 진행해 주시면 됩니다.',
    },
    {
      q: '부계정(다른 넥슨 ID) 캐릭터도 함께 관리할 수 있나요?',
      a: '가능합니다. 각 넥슨 계정으로 동일한 과정을 반복해 API 키를 발급한 뒤, 메케줄 상단 [API] 관리 창에서 여러 개의 키를 추가하고 별칭을 붙여 계정별로 깔끔하게 분리 관리할 수 있습니다.',
    },
  ];

  const renderClickableImage = (
    src: string,
    alt: string,
    eager = false,
    wrapperClassName = 'w-full max-w-2xl mx-auto',
    imgClassName = 'max-h-[420px]'
  ) => (
    <button
      type="button"
      onClick={() => setZoomedImage({ src, alt })}
      className={`group relative block overflow-hidden rounded-xl border border-th-border-card bg-th-pill-soft cursor-zoom-in text-left ${wrapperClassName}`}
      title="클릭하여 원본 크기로 확대"
    >
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        className={`w-full h-auto object-contain mx-auto block ${imgClassName}`}
      />
      <span className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-lg bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 group-hover:opacity-100 transition-opacity">
        <Maximize2 className="w-3 h-3" />
        <span>확대 보기</span>
      </span>
    </button>
  );

  return (
    <SubPageLayout currentPath="/guide">
      <div ref={topAnchorRef} className="space-y-6">
        {/* 상단 페이지 제목 및 돌아가기 */}
        <div className="space-y-3">
          <a
            href="/guide"
            onClick={(e) => {
              e.preventDefault();
              navigateSpa('/guide');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>이용 가이드로 돌아가기</span>
          </a>

          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-950/40 border border-orange-200/80 dark:border-orange-900/50 text-orange-600 dark:text-orange-400 text-[11px] font-bold">
                <Key className="w-3.5 h-3.5" />
                <span>단계별 발급 매뉴얼 (총 8단계)</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                NEXON Open API 키 발급 방법
              </h1>
              <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                메케줄에서 인게임 보스·퀘스트 클리어 현황을 자동 동기화하기 위해 필요한 공식 API 키 발급 과정을 화면 캡처와 함께 순서대로 정리했습니다.
              </p>
            </div>

            <a
              href="https://openapi.nexon.com"
              target="_blank"
              rel="noopener noreferrer"
              className="self-start sm:self-auto px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>넥슨 Open API 열기</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* 시작 전 핵심 요약 3박스 */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-th-card border border-th-border-card shadow-2xs flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200/80 dark:border-orange-900/50 flex items-center justify-center text-orange-500 flex-shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-slate-900 dark:text-white">약 1~2분 소요 · 무료</h2>
              <p className="mt-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
                넥슨 계정 로그인만으로 누구나 무료로 즉시 발급할 수 있습니다.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-th-card border border-th-border-card shadow-2xs flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 flex-shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-slate-900 dark:text-white">읽기 전용 · 로컬 보관</h2>
              <p className="mt-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
                게임 계정 조작 권한이 없으며, 등록한 키는 내 기기에만 저장됩니다.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-th-card border border-th-border-card shadow-2xs flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-900/50 flex items-center justify-center text-sky-600 dark:text-sky-400 flex-shrink-0">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-slate-900 dark:text-white">대표 URL·문구 원클릭 복사</h2>
              <p className="mt-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
                4단계·5단계에서 입력해야 하는 문구와 URL을 바로 복사할 수 있습니다.
              </p>
            </div>
          </div>
        </section>

        {/* 빠른 이동 목차 */}
        <nav aria-label="단계별 빠른 이동" className="p-4 rounded-2xl bg-th-card border border-th-border-card shadow-2xs space-y-2.5">
          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">빠른 이동</p>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'step-1', label: '01. 사이트 접속' },
              { id: 'step-2', label: '02. 약관 동의' },
              { id: 'step-3', label: '03. 게임·단계 선택' },
              { id: 'step-4', label: '04. 서비스명·설명' },
              { id: 'step-5', label: '05. URL·캐릭터 등록' },
              { id: 'step-6', label: '06. 목록 이동' },
              { id: 'step-7', label: '07. 앱 선택' },
              { id: 'step-8', label: '08. API 키 복사·등록' },
              { id: 'faq', label: '자주 묻는 질문' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="px-2.5 py-1.5 rounded-lg bg-th-pill-soft hover:bg-th-pill-hover border border-th-border-pill text-[11px] font-bold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        </nav>

        {/* 단계별 상세 가이드 */}
        <div className="space-y-5">
          {/* 1단계 */}
          <section id="step-1" className="scroll-mt-6 p-5 sm:p-6 rounded-2xl bg-th-card border border-th-border-card shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-3 border-b border-th-border-panel">
              <div className="flex items-center gap-2.5">
                <span className="px-2 py-0.5 rounded-md bg-orange-500 text-white font-bold text-xs">01</span>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  NEXON Open API 접속 및 애플리케이션 등록 메뉴 이동
                </h2>
              </div>
              <a
                href="https://openapi.nexon.com"
                target="_blank"
                rel="noopener noreferrer"
                className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <span>넥슨 Open API 바로가기</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            {renderClickableImage(
              '/API%20Guide/API%EB%B0%9C%EA%B8%89%20%EB%B0%A9%EB%B2%95%201.PNG',
              'NEXON Open API 마이 페이지에서 애플리케이션 등록 메뉴로 이동하는 화면',
              true
            )}
            <ul className="space-y-1.5 text-xs sm:text-[13px] font-medium text-slate-800 dark:text-slate-100 leading-relaxed list-disc pl-5">
              <li>넥슨 Open API 공식 사이트에 접속해 메케줄로 관리할 <strong>넥슨 계정으로 로그인</strong>합니다.</li>
              <li>상단 또는 우측 <strong>마이 페이지 → 애플리케이션 등록</strong> 메뉴로 이동합니다.</li>
              <li>부계정이 있다면 각 계정마다 별도로 로그인해 키를 발급할 수 있습니다.</li>
            </ul>
          </section>

          {/* 2단계 */}
          <section id="step-2" className="scroll-mt-6 p-5 sm:p-6 rounded-2xl bg-th-card border border-th-border-card shadow-2xs space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-th-border-panel">
              <span className="px-2 py-0.5 rounded-md bg-orange-500 text-white font-bold text-xs">02</span>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                API 이용 약관 확인 및 동의
              </h2>
            </div>
            {renderClickableImage(
              '/API%20Guide/API%EB%B0%9C%EA%B8%89%20%EB%B0%A9%EB%B2%95%202.PNG',
              'NEXON Open API 이용 약관 동의 화면'
            )}
            <p className="text-xs sm:text-[13px] font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
              NEXON Open API 이용 약관과 데이터 활용 정책을 모두 확인한 뒤 동의 항목에 체크하고 다음 단계로 진행합니다.
            </p>
          </section>

          {/* 3단계 */}
          <section id="step-3" className="scroll-mt-6 p-5 sm:p-6 rounded-2xl bg-th-card border border-th-border-card shadow-2xs space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-th-border-panel">
              <span className="px-2 py-0.5 rounded-md bg-orange-500 text-white font-bold text-xs">03</span>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                게임(메이플스토리) 및 서비스 단계 선택
              </h2>
            </div>
            {renderClickableImage(
              '/API%20Guide/API%EB%B0%9C%EA%B8%89%20%EB%B0%A9%EB%B2%95%203.PNG',
              '메이플스토리 게임과 서비스 단계 선택 화면'
            )}
            <ul className="space-y-1.5 text-xs sm:text-[13px] font-medium text-slate-800 dark:text-slate-100 leading-relaxed list-disc pl-5">
              <li>대상 게임 목록에서 <strong>메이플스토리</strong>를 선택합니다.</li>
              <li><strong>서비스 단계</strong>를 선택합니다.</li>
            </ul>
          </section>

          {/* 4단계 */}
          <section id="step-4" className="scroll-mt-6 p-5 sm:p-6 rounded-2xl bg-th-card border border-th-border-card shadow-2xs space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-th-border-panel">
              <span className="px-2 py-0.5 rounded-md bg-orange-500 text-white font-bold text-xs">04</span>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                언어 · 서비스명 · 서비스 설명 입력
              </h2>
            </div>
            {renderClickableImage(
              '/API%20Guide/API%EB%B0%9C%EA%B8%89%20%EB%B0%A9%EB%B2%95%204.PNG',
              '애플리케이션 언어, 서비스명, 서비스 설명 입력 화면'
            )}
            <ul className="space-y-1.5 text-xs sm:text-[13px] font-medium text-slate-800 dark:text-slate-100 leading-relaxed list-disc pl-5">
              <li>언어 항목에서 <strong>한국어</strong>를 선택합니다.</li>
              <li>서비스명에 <strong className="text-orange-600 dark:text-orange-400">메케줄</strong>을 입력합니다.</li>
              <li>서비스 설명란에 아래 문구를 그대로 복사해 붙여넣습니다.</li>
            </ul>

            <div className="p-3 rounded-xl bg-th-pill-soft border border-th-border-pill flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-relaxed select-all">
                {descText}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(descText, 'desc')}
                className="self-end sm:self-auto flex-shrink-0 px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-bold text-xs inline-flex items-center gap-1.5 transition-all cursor-pointer"
              >
                {copiedDesc ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedDesc ? '복사완료!' : '설명 복사'}</span>
              </button>
            </div>
          </section>

          {/* 5단계 */}
          <section id="step-5" className="scroll-mt-6 p-5 sm:p-6 rounded-2xl bg-th-card border border-th-border-card shadow-2xs space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-th-border-panel">
              <span className="px-2 py-0.5 rounded-md bg-orange-500 text-white font-bold text-xs">05</span>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                개발 환경 · 대표 URL · 캐릭터 선택 및 등록
              </h2>
            </div>

            <div className="flex flex-col md:flex-row items-center md:items-end justify-center gap-3.5">
              {renderClickableImage(
                '/API%20Guide/API%EB%B0%9C%EA%B8%89%20%EB%B0%A9%EB%B2%95%205.PNG',
                '개발 환경 Web 선택 및 URL 입력 화면',
                false,
                'w-full md:flex-1 min-w-0 max-w-2xl',
                'max-h-[440px]'
              )}
              {renderClickableImage(
                '/API%20Guide/APi%EB%B0%9C%EA%B8%89%20%EB%B0%A9%EB%B2%95%206.PNG',
                '캐릭터 선택 후 등록 버튼 클릭 화면',
                false,
                'w-40 sm:w-44 md:w-44 flex-shrink-0',
                'max-h-[150px] bg-white'
              )}
            </div>

            <ul className="space-y-1.5 text-xs sm:text-[13px] font-medium text-slate-800 dark:text-slate-100 leading-relaxed list-disc pl-5">
              <li>개발 환경에서 <strong>Web</strong>을 선택합니다.</li>
              <li>URL 입력란에 아래 주소를 입력합니다.</li>
              <li>연동할 계정의 대표 <strong>캐릭터를 선택</strong>한 뒤 <strong>등록</strong> 버튼을 누르면 API 키가 발급됩니다.</li>
            </ul>

            <div className="p-3 rounded-xl bg-th-pill-soft border border-th-border-pill flex items-center justify-between gap-2.5">
              <span className="text-xs sm:text-sm font-mono font-bold text-blue-600 dark:text-blue-400 select-all truncate">
                {urlText}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(urlText, 'url')}
                className="flex-shrink-0 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs inline-flex items-center gap-1.5 transition-all cursor-pointer"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? '복사완료!' : 'URL 복사'}</span>
              </button>
            </div>
          </section>

          {/* 6단계 */}
          <section id="step-6" className="scroll-mt-6 p-5 sm:p-6 rounded-2xl bg-th-card border border-th-border-card shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-th-border-panel">
              <div className="flex items-center gap-2.5">
                <span className="px-2 py-0.5 rounded-md bg-orange-500 text-white font-bold text-xs">06</span>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  애플리케이션 목록으로 이동
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-600 text-white font-bold text-[11px] shadow-2xs">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
                발급된 API 가져오기
              </span>
            </div>
            {renderClickableImage(
              '/API%20Guide/API%EB%B0%9C%EA%B8%89%20%EB%B0%A9%EB%B2%95%207.PNG',
              '마이 페이지에서 애플리케이션 목록 메뉴로 이동하는 화면'
            )}
            <p className="text-xs sm:text-[13px] font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
              발급이 완료되면 다시 <strong>마이 페이지 → 애플리케이션 목록</strong>으로 이동해 방금 생성한 항목을 확인합니다.
            </p>
          </section>

          {/* 7단계 */}
          <section id="step-7" className="scroll-mt-6 p-5 sm:p-6 rounded-2xl bg-th-card border border-th-border-card shadow-2xs space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-th-border-panel">
              <span className="px-2 py-0.5 rounded-md bg-orange-500 text-white font-bold text-xs">07</span>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                목록에서 '메이플스토리' 애플리케이션 클릭
              </h2>
            </div>
            {renderClickableImage(
              '/API%20Guide/API%EB%B0%9C%EA%B8%89%20%EB%B0%A9%EB%B2%95%208.PNG',
              '애플리케이션 목록에서 메이플스토리 항목을 클릭하는 화면'
            )}
            <p className="text-xs sm:text-[13px] font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
              목록에 등록된 <strong>메이플스토리</strong> 애플리케이션을 클릭해 상세 정보 화면을 엽니다.
            </p>
          </section>

          {/* 8단계 */}
          <section id="step-8" className="scroll-mt-6 p-5 sm:p-6 rounded-2xl bg-th-card border border-th-border-card shadow-2xs space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-th-border-panel">
              <span className="px-2 py-0.5 rounded-md bg-orange-500 text-white font-bold text-xs">08</span>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                발급된 API 키 복사 후 메케줄에 등록
              </h2>
            </div>
            {renderClickableImage(
              '/API%20Guide/API%EB%B0%9C%EA%B8%89%20%EB%B0%A9%EB%B2%95%209.PNG',
              '발급된 NEXON Open API 키 확인 및 복사 화면'
            )}
            <ul className="space-y-1.5 text-xs sm:text-[13px] font-medium text-slate-800 dark:text-slate-100 leading-relaxed list-disc pl-5">
              <li>화면에 표시된 <strong>API Key</strong>를 복사합니다. (앞뒤 공백 없이 전체 문자열 복사)</li>
              <li>메케줄 상단 우측의 <strong>[API]</strong> 버튼(또는 첫 화면의 <strong>[API 키 등록하기]</strong>)을 눌러 키를 붙여넣고 저장합니다.</li>
              <li>등록 직후 캐릭터 검색 창에서 닉네임을 검색해 추가하면 인게임 일일·주간 숙제와 보스 현황이 자동으로 불러와집니다.</li>
            </ul>

            <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/50 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="text-[11px] sm:text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                <strong>데이터 반영 팁:</strong> 게임에서 보스를 처치하거나 퀘스트를 완료한 뒤 약 <strong>5~10분 후</strong> API에 반영됩니다. 바로 확인하고 싶다면 인게임에서 <strong>채널 이동 · 캐시샵 이동 · 로그아웃</strong> 중 하나를 진행한 뒤 메케줄에서 새로고침해 주세요.
              </p>
            </div>
          </section>
        </div>

        {/* 자주 묻는 질문 (FAQ) */}
        <section id="faq" className="scroll-mt-6 space-y-3 pt-2">
          <div className="flex items-center gap-2 pb-2 border-b border-th-border-panel">
            <HelpCircle className="w-4 h-4 text-orange-500" />
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              발급·연동 자주 묻는 질문
            </h2>
          </div>

          <div className="space-y-2.5">
            {faqItems.map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-th-card border border-th-border-card shadow-2xs space-y-1.5"
              >
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  Q. {item.q}
                </h3>
                <p className="text-xs font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 하단 이동 카드 */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <a
            href="/guide"
            onClick={(e) => {
              e.preventDefault();
              navigateSpa('/guide');
            }}
            className="p-4 rounded-2xl bg-th-card hover:bg-th-card-hover border border-th-border-card hover:border-orange-400/70 transition-colors flex items-center justify-between gap-3 shadow-2xs"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-th-pill-soft border border-th-border-pill flex items-center justify-center text-orange-500 flex-shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  메케줄 전체 이용 가이드
                </p>
                <p className="text-[11px] font-medium text-slate-700 dark:text-slate-200 truncate">
                  다계정, 리셋 시간표, 심볼 강화 비용 요약
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
          </a>

          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateSpa('/');
            }}
            className="p-4 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white transition-colors flex items-center justify-between gap-3 shadow-xs"
          >
            <div className="min-w-0">
              <p className="text-xs font-bold truncate">스케줄러로 돌아가기</p>
              <p className="text-[11px] text-orange-100 truncate">
                복사한 API 키를 등록하고 시작하기
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-white/90 flex-shrink-0" />
          </a>
        </section>

        {/* 우측 하단 맨 위로 이동 버튼 */}
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="맨 위로 이동"
          title="맨 위로 이동"
          className="fixed bottom-5 right-5 z-40 w-10 h-10 rounded-full bg-orange-500 hover:bg-orange-600 active:scale-95 text-white shadow-md flex items-center justify-center transition-all cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      </div>

      {/* 이미지 클릭 확대 라이트박스 */}
      {zoomedImage && (
        <div
          onClick={() => setZoomedImage(null)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setZoomedImage(null)}
            aria-label="확대 닫기"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={zoomedImage.src}
            alt={zoomedImage.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90vh] object-contain rounded-xl shadow-2xl cursor-default"
          />
        </div>
      )}
    </SubPageLayout>
  );
};
