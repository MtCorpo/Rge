interface LoginScreenProps {
  onGuestEnter: () => void;
  onSignIn: () => void;
  onToggleLang: () => void;
  authBusy: boolean;
  lang: 'pl' | 'en';
}

const LOGIN_ARTWORK_URL = './assets/aistudio/Gemini_Generated_Image_4_aa975e02.jpeg';

export function LoginScreen({
  onGuestEnter,
  onSignIn,
  onToggleLang,
  authBusy,
  lang,
}: LoginScreenProps) {
  return (
    <main
      aria-label="Ekran logowania Rec Global Eco"
      className="min-h-screen w-full bg-[#0B0D10] flex items-center justify-center overflow-hidden select-none"
    >
      {/* 16:9 locked stage matching the 1344x756 artwork so every graphic tile aligns 1:1 with its interactive button */}
      <div className="relative aspect-video w-full max-w-[calc(100vh*16/9)] max-h-screen overflow-hidden">
        <img
          src={LOGIN_ARTWORK_URL}
          alt="Rec Global Eco — Recykling i przetwórstwo bezemisyjne"
          className="w-full h-full object-fill block pointer-events-none"
          draggable={false}
        />

        {/* Top-right tile: PL / EN language selector */}
        <button
          type="button"
          onClick={onToggleLang}
          aria-label={lang === 'pl' ? 'Zmień język (PL / EN)' : 'Switch language (EN / PL)'}
          title={lang === 'pl' ? 'PL / EN' : 'EN / PL'}
          className="absolute left-[85.8%] top-[4.0%] w-[11.2%] h-[9.4%] rounded-lg bg-transparent hover:bg-white/10 active:bg-white/15 focus-visible:outline-2 focus-visible:outline-emerald-400 transition-colors cursor-pointer"
        />

        {/* Center amber tile: Wejdź jako gość */}
        <button
          type="button"
          onClick={onGuestEnter}
          aria-label="Wejdź jako gość"
          className="absolute left-[35.4%] top-[79.2%] w-[29.2%] h-[7.5%] rounded-lg bg-transparent hover:bg-white/10 active:bg-white/15 focus-visible:outline-2 focus-visible:outline-amber-300 transition-colors cursor-pointer"
        />

        {/* Center dark slate tile: Zaloguj się */}
        <button
          type="button"
          disabled={authBusy}
          onClick={onSignIn}
          aria-label="Zaloguj się"
          className="absolute left-[35.4%] top-[88.1%] w-[29.2%] h-[7.5%] rounded-lg bg-transparent hover:bg-white/10 active:bg-white/15 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-emerald-400 transition-colors cursor-pointer"
        />
      </div>
    </main>
  );
}
