import { disablePush } from '../bookings/BookingNotifications';
import { useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole, LogOut, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { errorMessage } from '../../lib/callable';
import { useSession } from './SessionProvider';
import { ProfileForm } from './ProfileForm';
import { ProfileSummaryCard } from './ProfileSummaryCard';
import { loginInputSchema, signupInputSchema } from './auth-validation';
import { AUTH_SUCCESS_PATH, authEmailRedirectUrl, authCallbackError, isAuthCallback } from './auth-redirect';

export function AuthPage() {
  const { user, profile, loading, profileLoading, profileError, refreshProfile } = useSession();
  const location = useLocation();
  const [arrivedFromAuth] = useState(() => isAuthCallback(location));
  const [authCompleted, setAuthCompleted] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(() => {
    const code = authCallbackError(location);
    return code ? errorMessage({ code }) : '';
  });
  const [signupResult, setSignupResult] = useState<{ email: string; requiresConfirmation: boolean } | null>(null);
  const [resendNotice, setResendNotice] = useState('');
  const pending = useRef(false);
  const signingUp = mode === 'signup';
  const signupConfirmed = Boolean(signupResult?.requiresConfirmation && user?.email?.toLowerCase() === signupResult.email.toLowerCase());
  const signupProfileReady = Boolean(signupResult && (!signupResult.requiresConfirmation || signupConfirmed) && user &&
    profile?.uid === user.id && !profileLoading && !profileError);
  const readyToRedirect = Boolean(!loading && user && (authCompleted || arrivedFromAuth || signupConfirmed) && !busy && !error &&
    (!signupResult?.requiresConfirmation || signupConfirmed));

  const clearMessages = () => setError('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    clearMessages();
    const parsed = signingUp ? signupInputSchema.safeParse({ email, password, confirmPassword }) : loginInputSchema.safeParse({ email, password });
    if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
    const credentials = { email: parsed.data.email, password: parsed.data.password };
    pending.current = true; setBusy(true);
    try {
      if (signingUp) {
        setSignupResult(null); setResendNotice(''); setAuthCompleted(false);
        const { data, error } = await supabase.auth.signUp({ ...credentials, options: { emailRedirectTo: authEmailRedirectUrl() } });
        if (error) throw error;
        if (!data.user && !data.session) throw { code: 'auth_signup_result_missing' };
        setSignupResult({ email: credentials.email, requiresConfirmation: !data.session });
        setAuthCompleted(Boolean(data.session));
        if (!data.session) setMode('login');
      } else {
        const { data, error } = await supabase.auth.signInWithPassword(credentials);
        if (error) {
          if (error.code === 'email_not_confirmed') setSignupResult({ email: credentials.email, requiresConfirmation: true });
          throw error;
        }
        if (!data.user || !data.session) throw { code: 'auth_session_missing' };
        setSignupResult(null); setResendNotice(''); setAuthCompleted(true);
      }
      setPassword(''); setConfirmPassword(''); setShowPassword(false);
    } catch (err) { setError(errorMessage(err)); }
    finally { pending.current = false; setBusy(false); }
  }

  async function logout() {
    if (pending.current) return;
    pending.current = true; setBusy(true); clearMessages();
    try {
      await disablePush().catch(() => {});
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setSignupResult(null);
      setResendNotice('');
      setAuthCompleted(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    if (pending.current || !signupResult?.requiresConfirmation || signupConfirmed) return;
    pending.current = true; setBusy(true); clearMessages(); setResendNotice('');
    try {
      const { error } = await supabase.auth.resend({ type: 'signup', email: signupResult.email,
        options: { emailRedirectTo: authEmailRedirectUrl() } });
      if (error) throw error;
      setResendNotice('Vui lòng kiểm tra hộp thư và thư rác để tìm email xác minh mới nhất.');
    } catch (err) { setError(errorMessage(err)); }
    finally { pending.current = false; setBusy(false); }
  }

  if (readyToRedirect) {
    return <Navigate to={AUTH_SUCCESS_PATH} replace/>;
  }

  return <div className="inner-page account-page">
    <header className="page-heading">
      <div><h1>Tài khoản</h1><p>{user ? 'Cập nhật thông tin cá nhân và xe máy.' : 'Đăng nhập để tìm chuyến hoặc đăng chuyến của bạn.'}</p></div>
    </header>
    {signupResult && (
      <section className="notice signup-feedback" aria-labelledby="signup-result-title">
        <ShieldCheck size={24}/>
        <div>
          <div role="status" aria-live="polite">
            <h2 id="signup-result-title">{signupResult.requiresConfirmation && !signupConfirmed
              ? 'Kiểm tra email để hoàn tất đăng ký' : signupProfileReady ? 'Tài khoản đã sẵn sàng' : 'Đang hoàn tất hồ sơ tài khoản'}</h2>
            <p>{signupResult.requiresConfirmation && !signupConfirmed
              ? `Mở liên kết trong email gửi tới ${signupResult.email} để xác minh tài khoản. Nếu đã có tài khoản, hãy đăng nhập.`
              : signupProfileReady ? 'Đã lưu hồ sơ. Bạn có thể bổ sung thông tin bên dưới.'
              : profileError ? 'Đã tạo tài khoản. Chọn “Tải lại hồ sơ” để thử lại.'
                : 'Đã tạo tài khoản. Đang tải hồ sơ…'}</p>
          </div>
          {signupResult.requiresConfirmation && !signupConfirmed && <button className="text-button" type="button" disabled={busy} onClick={resendConfirmation}>{busy ? 'Đang xử lý...' : 'Gửi lại email xác minh'}</button>}
          {resendNotice && <p className="form-notice" role="status">{resendNotice}</p>}
        </div>
      </section>
    )}
    <div className="account-layout">
      <section className="account-panel">
        {loading ? <div className="content-skeleton" role="status" aria-label="Đang tải tài khoản"><div/><div/><div/></div> : user ? <>
          <div className="profile-identity">
            <span className="profile-avatar" aria-hidden="true">{(profile?.displayName ?? user.email ?? 'V').slice(0, 1).toUpperCase()}</span>
            <div><h2>{profile?.displayName ?? 'Tài khoản của bạn'}</h2><p>{user.email}</p></div>
          </div>
          {!signupResult && <p className="account-description" role="status">Bạn đã đăng nhập.</p>}
          {profileLoading && <p className="account-description" role="status">Đang tải hồ sơ...</p>}
          {profile && <ProfileSummaryCard profile={profile}/>}
          {profileError && <p className="form-error" role="alert">{profileError}</p>}
          <div className="profile-actions">
            <button className="button secondary" type="button" disabled={profileLoading || busy} onClick={refreshProfile}><RefreshCw size={16}/>Tải lại hồ sơ</button>
            <button className="text-button" type="button" disabled={busy} onClick={logout}><LogOut size={16}/>{busy ? 'Đang đăng xuất...' : 'Đăng xuất'}</button>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          {profile && <ProfileForm profile={profile} onSaved={refreshProfile}/>}
        </> : <>
          <h2>{signingUp ? 'Tạo tài khoản' : 'Đăng nhập'}</h2>
          <form className="login-form" onSubmit={submit} noValidate aria-busy={busy}>
            <div className="form-field"><label htmlFor="email">Email</label><div className="form-input"><Mail size={18}/><input id="email" name="email" type="email" autoComplete="username" placeholder="Email của bạn" value={email} required disabled={busy} onChange={event => { setEmail(event.target.value); clearMessages(); }}/></div></div>
            <div className="form-field">
              <label htmlFor="password">Mật khẩu</label>
              <div className="form-input">
                <LockKeyhole size={18}/>
                <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete={signingUp ? 'new-password' : 'current-password'} placeholder={signingUp ? 'Ít nhất 8 ký tự' : 'Nhập mật khẩu'} value={password} required minLength={signingUp ? 8 : undefined} disabled={busy} aria-describedby={signingUp ? 'password-hint' : undefined} onChange={event => { setPassword(event.target.value); clearMessages(); }}/>
                <button className="icon-button" type="button" disabled={busy} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
              </div>
              {signingUp && <p id="password-hint" className="field-hint">Dùng ít nhất 8 ký tự.</p>}
            </div>
            {signingUp && <div className="form-field"><label htmlFor="confirm-password">Nhập lại mật khẩu</label><div className="form-input"><LockKeyhole size={18}/><input id="confirm-password" name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} required disabled={busy} onChange={event => { setConfirmPassword(event.target.value); clearMessages(); }}/></div></div>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button primary login-button" disabled={busy} type="submit">{busy ? signingUp ? 'Đang đăng ký...' : 'Đang đăng nhập...' : signingUp ? 'Đăng ký' : 'Đăng nhập'}{!busy && <ArrowRight size={17}/>}</button>
          </form>
          <p className="signup-note"><span>{signingUp ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}</span><button className="text-button" type="button" disabled={busy} onClick={() => { setMode(signingUp ? 'login' : 'signup'); setPassword(''); setConfirmPassword(''); setShowPassword(false); clearMessages(); }}>{signingUp ? 'Đăng nhập' : 'Đăng ký'}</button></p>
        </>}
      </section>
      <aside className="account-story">
        <img src="/images/ride-home.jpg" srcSet="/images/ride-home-small.jpg 720w, /images/ride-home-medium.jpg 960w, /images/ride-home.jpg 1400w" sizes="(min-width: 768px) 50vw, calc(100vw - 40px)" width="1400" height="933" loading="lazy" decoding="async" alt="Chuyến đi xe máy qua những cánh đồng xanh"/>
        <div className="account-story-body">
          <ShieldCheck size={24}/><h2>Trước khi đi cùng</h2>
          <p>Bạn có thể xem điều kiện đặt chuyến và đăng chuyến ngay trong hồ sơ.</p>
          <ul className="trust-points">
            <li><CheckCircle2 size={16}/><span>Chỉ dùng dữ liệu mẫu, không gửi giấy tờ thật.</span></li>
            <li><CheckCircle2 size={16}/><span>Thêm loại xe và biển số nếu bạn muốn cầm lái.</span></li>
            <li><CheckCircle2 size={16}/><span>Xem yêu cầu đã gửi ở mục Chuyến của tôi.</span></li>
          </ul>
        </div>
      </aside>
    </div>
  </div>;
}
