import { AddLinkEventTracker, GetSessionDataManager, ILinkEventTracker, RemoveLinkEventTracker } from '@olympus/renderer';
import { FC, JSX, KeyboardEvent, useEffect, useMemo, useState } from 'react';
import {
    FaArrowLeft,
    FaCheckCircle,
    FaChevronRight,
    FaEnvelope,
    FaExclamationTriangle,
    FaEye,
    FaEyeSlash,
    FaIdBadge,
    FaInfoCircle,
    FaKey,
    FaShieldAlt,
    FaUserCog
} from 'react-icons/fa';
import { GetConfigurationValue, getAccessToken, LocalizeText, localizeWithFallback } from '../../api';
import { LayoutAvatarImageView, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;

const USERNAME_RE = /^[A-Za-z0-9._-]{3,25}$/;
const MIN_USERNAME_LENGTH = 3;
const MAX_USERNAME_LENGTH = 25;

type FeedbackKind = 'error' | 'success';
type Section = 'menu' | 'password' | 'email' | 'username';

type StrengthTone = 'weak' | 'fair' | 'good' | 'strong';

const passwordStrength = (value: string): { score: number; labelKey: string; tone: StrengthTone } => {
    if (!value) return { score: 0, labelKey: '', tone: 'weak' };

    let score = 0;
    if (value.length >= MIN_PASSWORD_LENGTH) score++;
    if (value.length >= 12) score++;
    if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score++;
    if (/\d/.test(value)) score++;
    if (/[^A-Za-z0-9]/.test(value)) score++;

    if (score <= 1) return { score: 1, labelKey: 'usersettings.strength.weak', tone: 'weak' };
    if (score === 2) return { score: 2, labelKey: 'usersettings.strength.fair', tone: 'fair' };
    if (score === 3) return { score: 3, labelKey: 'usersettings.strength.good', tone: 'good' };
    return { score: 4, labelKey: 'usersettings.strength.strong', tone: 'strong' };
};

export const UserAccountSettingsView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [section, setSection] = useState<Section>('menu');
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showCurrent, setShowCurrent] = useState(false);
    const [showNew, setShowNew] = useState(false);
    const [emailCurrentPassword, setEmailCurrentPassword] = useState('');
    const [newEmail, setNewEmail] = useState('');
    const [showEmailPassword, setShowEmailPassword] = useState(false);
    const [usernameCurrentPassword, setUsernameCurrentPassword] = useState('');
    const [newUsername, setNewUsername] = useState('');
    const [showUsernamePassword, setShowUsernamePassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState<{ kind: FeedbackKind; message: string } | null>(null);

    const session = useMemo(() => {
        try {
            const manager = GetSessionDataManager();
            return {
                username: manager?.userName ?? '',
                figure: manager?.figure ?? ''
            };
        } catch {
            return { username: '', figure: '' };
        }
    }, [isVisible]);

    const strength = useMemo(() => passwordStrength(newPassword), [newPassword]);

    const resetForm = () => {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setShowCurrent(false);
        setShowNew(false);
        setEmailCurrentPassword('');
        setNewEmail('');
        setShowEmailPassword(false);
        setUsernameCurrentPassword('');
        setNewUsername('');
        setShowUsernamePassword(false);
        setFeedback(null);
    };

    const close = () => {
        setIsVisible(false);
        setSection('menu');
        resetForm();
        setSubmitting(false);
    };

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');
                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        close();
                        return;
                    case 'toggle':
                        setIsVisible((prev) => !prev);
                        return;
                }
            },
            eventUrlPrefix: 'user-account-settings/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    const submitPasswordChange = async () => {
        if (submitting) return;

        setFeedback(null);

        if (!currentPassword || !newPassword || !confirmPassword) {
            setFeedback({ kind: 'error', message: localizeWithFallback('usersettings.error.fields_required', 'All fields are required.') });
            return;
        }

        if (newPassword.length < MIN_PASSWORD_LENGTH) {
            setFeedback({ kind: 'error', message: LocalizeText('usersettings.error.password_min', ['count'], [MIN_PASSWORD_LENGTH.toString()]) });
            return;
        }

        if (newPassword.length > MAX_PASSWORD_LENGTH) {
            setFeedback({ kind: 'error', message: localizeWithFallback('usersettings.error.password_long', 'The password is too long.') });
            return;
        }

        if (newPassword !== confirmPassword) {
            setFeedback({ kind: 'error', message: localizeWithFallback('usersettings.error.password_mismatch', "The new passwords don't match.") });
            return;
        }

        if (newPassword === currentPassword) {
            setFeedback({
                kind: 'error',
                message: localizeWithFallback('usersettings.error.password_same', 'Your new password must be different from your current one.')
            });
            return;
        }

        const token = getAccessToken();
        if (!token) {
            setFeedback({ kind: 'error', message: localizeWithFallback('usersettings.error.not_authenticated', "You're not signed in. Please log in again.") });
            return;
        }

        const endpoint = GetConfigurationValue<string>('account.change-password.endpoint', '/api/auth/change-password');

        setSubmitting(true);
        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    Authorization: `Bearer ${token}`,
                    'X-Requested-With': 'NitroUserAccountSettings'
                },
                body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
            });

            let payload: Record<string, unknown> = {};
            try {
                payload = await response.json();
            } catch {}

            if (!response.ok) {
                const message =
                    typeof payload.error === 'string' && payload.error
                        ? payload.error
                        : LocalizeText('usersettings.error.request_failed', ['status'], [response.status.toString()]);
                setFeedback({ kind: 'error', message });
                return;
            }

            const message =
                typeof payload.message === 'string' && payload.message
                    ? payload.message
                    : localizeWithFallback('usersettings.success.password', 'Password updated successfully.');
            setFeedback({ kind: 'success', message });
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setShowCurrent(false);
            setShowNew(false);
        } catch {
            setFeedback({ kind: 'error', message: localizeWithFallback('usersettings.error.network', "Couldn't reach the server. Please try again.") });
        } finally {
            setSubmitting(false);
        }
    };

    const submitEmailChange = async () => {
        if (submitting) return;

        setFeedback(null);

        if (!emailCurrentPassword || !newEmail) {
            setFeedback({ kind: 'error', message: localizeWithFallback('usersettings.error.fields_required', 'All fields are required.') });
            return;
        }

        if (newEmail.length > MAX_EMAIL_LENGTH) {
            setFeedback({ kind: 'error', message: localizeWithFallback('usersettings.error.email_long', 'The email address is too long.') });
            return;
        }

        if (!EMAIL_RE.test(newEmail)) {
            setFeedback({ kind: 'error', message: localizeWithFallback('usersettings.error.email_invalid', 'Please enter a valid email address.') });
            return;
        }

        const token = getAccessToken();
        if (!token) {
            setFeedback({ kind: 'error', message: localizeWithFallback('usersettings.error.not_authenticated', "You're not signed in. Please log in again.") });
            return;
        }

        const endpoint = GetConfigurationValue<string>('account.change-email.endpoint', '/api/auth/change-email');

        setSubmitting(true);
        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    Authorization: `Bearer ${token}`,
                    'X-Requested-With': 'NitroUserAccountSettings'
                },
                body: JSON.stringify({ currentPassword: emailCurrentPassword, newEmail })
            });

            let payload: Record<string, unknown> = {};
            try {
                payload = await response.json();
            } catch {}

            if (!response.ok) {
                const message =
                    typeof payload.error === 'string' && payload.error
                        ? payload.error
                        : LocalizeText('usersettings.error.request_failed', ['status'], [response.status.toString()]);
                setFeedback({ kind: 'error', message });
                return;
            }

            const message =
                typeof payload.message === 'string' && payload.message
                    ? payload.message
                    : localizeWithFallback('usersettings.success.email', 'Email updated successfully.');
            setFeedback({ kind: 'success', message });
            setEmailCurrentPassword('');
            setNewEmail('');
            setShowEmailPassword(false);
        } catch {
            setFeedback({ kind: 'error', message: localizeWithFallback('usersettings.error.network', "Couldn't reach the server. Please try again.") });
        } finally {
            setSubmitting(false);
        }
    };

    const submitUsernameChange = async () => {
        if (submitting) return;

        setFeedback(null);

        if (!usernameCurrentPassword || !newUsername) {
            setFeedback({ kind: 'error', message: localizeWithFallback('usersettings.error.fields_required', 'All fields are required.') });
            return;
        }

        if (newUsername.length < MIN_USERNAME_LENGTH || newUsername.length > MAX_USERNAME_LENGTH) {
            setFeedback({
                kind: 'error',
                message: LocalizeText('usersettings.error.username_length', ['min', 'max'], [MIN_USERNAME_LENGTH.toString(), MAX_USERNAME_LENGTH.toString()])
            });
            return;
        }

        if (!USERNAME_RE.test(newUsername)) {
            setFeedback({
                kind: 'error',
                message: localizeWithFallback(
                    'usersettings.error.username_invalid',
                    'Your username can only contain letters, numbers, dots, underscores and hyphens.'
                )
            });
            return;
        }

        if (newUsername === session.username) {
            setFeedback({
                kind: 'error',
                message: localizeWithFallback('usersettings.error.username_same', 'Your new username must be different from your current one.')
            });
            return;
        }

        const token = getAccessToken();
        if (!token) {
            setFeedback({ kind: 'error', message: localizeWithFallback('usersettings.error.not_authenticated', "You're not signed in. Please log in again.") });
            return;
        }

        const endpoint = GetConfigurationValue<string>('account.change-username.endpoint', '/api/auth/change-username');

        setSubmitting(true);
        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    Authorization: `Bearer ${token}`,
                    'X-Requested-With': 'NitroUserAccountSettings'
                },
                body: JSON.stringify({ currentPassword: usernameCurrentPassword, newUsername })
            });

            let payload: Record<string, unknown> = {};
            try {
                payload = await response.json();
            } catch {}

            if (!response.ok) {
                const message =
                    typeof payload.error === 'string' && payload.error
                        ? payload.error
                        : LocalizeText('usersettings.error.request_failed', ['status'], [response.status.toString()]);
                setFeedback({ kind: 'error', message });
                return;
            }

            const message =
                typeof payload.message === 'string' && payload.message
                    ? payload.message
                    : localizeWithFallback('usersettings.success.username', 'Username updated. Log in again with your new name.');
            setFeedback({ kind: 'success', message });
            setUsernameCurrentPassword('');
            setNewUsername('');
            setShowUsernamePassword(false);

            // The server has dropped our session — clear local credentials and bounce
            // the user back to the login screen so the whole client reloads cleanly.
            try {
                window.localStorage.removeItem('nitro.access.token');
            } catch {}
            try {
                window.localStorage.removeItem('nitro.access.token.exp');
            } catch {}
            window.setTimeout(() => {
                try {
                    window.location.reload();
                } catch {}
            }, 2500);
        } catch {
            setFeedback({ kind: 'error', message: localizeWithFallback('usersettings.error.network', "Couldn't reach the server. Please try again.") });
        } finally {
            setSubmitting(false);
        }
    };

    if (!isVisible) return null;

    const backToMenu = () => {
        resetForm();
        setSection('menu');
    };

    const openSection = (next: Section) => {
        resetForm();
        setSection(next);
    };

    const submitOnEnter = (submit: () => void) => (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== 'Enter') return;

        event.preventDefault();
        submit();
    };

    const toggleLabel = (shown: boolean) =>
        shown
            ? localizeWithFallback('usersettings.aria.hide_password', 'Nascondi password')
            : localizeWithFallback('usersettings.aria.show_password', 'Mostra password');

    const feedbackView = feedback && (
        <div className={`ui-alert ui-alert--${feedback.kind}`} role={feedback.kind === 'error' ? 'alert' : 'status'}>
            {feedback.kind === 'error' ? <FaExclamationTriangle size={12} /> : <FaCheckCircle size={12} />}
            <span>{feedback.message}</span>
        </div>
    );

    const actions = (submit: () => void, label: string, busyLabel: string) => (
        <div className="ui-actions">
            <button type="button" className="ui-pill" disabled={submitting} onClick={backToMenu}>
                {localizeWithFallback('usersettings.btn.cancel', 'Annulla')}
            </button>
            <button type="button" className="ui-pill ui-pill--accent" disabled={submitting} onClick={submit}>
                {submitting ? busyLabel : label}
            </button>
        </div>
    );

    const sectionHead = (icon: JSX.Element, title: string) => (
        <div className="ui-section-head">
            <button type="button" className="ui-back" disabled={submitting} aria-label={localizeWithFallback('generic.back', 'Indietro')} onClick={backToMenu}>
                <FaArrowLeft size={11} />
            </button>
            <span className="ui-section-head__icon">{icon}</span>
            <span className="ui-section-head__title">{title}</span>
        </div>
    );

    const passwordField = (label: string, value: string, onChange: (next: string) => void, shown: boolean, onToggle: () => void, autoComplete: string) => (
        <label className="ui-field">
            <span className="ui-field__label">{label}</span>
            <div className="ui-input-wrap">
                <FaKey className="ui-input-wrap__icon" size={12} />
                <input
                    type={shown ? 'text' : 'password'}
                    className="ui-input"
                    autoComplete={autoComplete}
                    maxLength={MAX_PASSWORD_LENGTH}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    disabled={submitting}
                />
                <button type="button" className="ui-input-wrap__action" aria-label={toggleLabel(shown)} onClick={onToggle}>
                    {shown ? <FaEyeSlash size={12} /> : <FaEye size={12} />}
                </button>
            </div>
        </label>
    );

    const confirmMismatch = confirmPassword.length > 0 && confirmPassword !== newPassword;
    const confirmOk = confirmPassword.length > 0 && confirmPassword === newPassword;
    const emailInvalid = newEmail.length > 0 && !EMAIL_RE.test(newEmail);
    const usernameInvalid = newUsername.length > 0 && (!USERNAME_RE.test(newUsername) || newUsername === session.username);

    return (
        <NitroCardView className="user-account-settings-window ui-flat ui-flat--brand min-w-0 w-[360px]" theme="primary-slim" uniqueKey="user-account-settings">
            <NitroCardHeaderView headerText="" onCloseClick={close}>
                <div className="ui-brand">
                    <div className="ui-brand__icon ui-brand__icon--avatar">
                        {session.figure ? (
                            <LayoutAvatarImageView figure={session.figure} direction={2} headOnly compactHead compactHeadSize={44} compactHeadPadding={0} />
                        ) : (
                            <FaUserCog size={22} />
                        )}
                    </div>
                    <div className="ui-brand__copy">
                        <span className="ui-brand__title">{session.username || localizeWithFallback('usersettings.guest', 'Ospite')}</span>
                        <span className="ui-brand__subtitle">{localizeWithFallback('usersettings.subtitle', 'Gestisci il tuo account e la sicurezza')}</span>
                    </div>
                </div>
            </NitroCardHeaderView>

            <NitroCardContentView>
                {section === 'menu' && (
                    <>
                        <span className="ui-eyebrow">{localizeWithFallback('usersettings.menu.section', 'Account')}</span>
                        <button type="button" className="ui-row ui-row--click" onClick={() => openSection('password')}>
                            <span className="ui-row__icon ui-row__icon--accent">
                                <FaKey />
                            </span>
                            <span className="ui-row__copy">
                                <span className="ui-row__title">{localizeWithFallback('usersettings.menu.password.title', 'Reimposta password')}</span>
                                <span className="ui-row__desc">
                                    {localizeWithFallback('usersettings.menu.password.desc', 'Cambia la password che usi per accedere.')}
                                </span>
                            </span>
                            <FaChevronRight className="ui-row__chevron" />
                        </button>
                        <button type="button" className="ui-row ui-row--click" onClick={() => openSection('email')}>
                            <span className="ui-row__icon">
                                <FaEnvelope />
                            </span>
                            <span className="ui-row__copy">
                                <span className="ui-row__title">{localizeWithFallback('usersettings.menu.email.title', 'Cambia email')}</span>
                                <span className="ui-row__desc">
                                    {localizeWithFallback('usersettings.menu.email.desc', "Aggiorna l'indirizzo email del tuo account.")}
                                </span>
                            </span>
                            <FaChevronRight className="ui-row__chevron" />
                        </button>
                        <button type="button" className="ui-row ui-row--click" onClick={() => openSection('username')}>
                            <span className="ui-row__icon">
                                <FaIdBadge />
                            </span>
                            <span className="ui-row__copy">
                                <span className="ui-row__title">{localizeWithFallback('usersettings.menu.username.title', 'Cambia nome utente')}</span>
                                <span className="ui-row__desc">
                                    {localizeWithFallback('usersettings.menu.username.desc', 'Scegli un nuovo nome. Dovrai accedere di nuovo.')}
                                </span>
                            </span>
                            <FaChevronRight className="ui-row__chevron" />
                        </button>
                        <div className="ui-row ui-row--muted">
                            <span className="ui-row__icon">
                                <FaShieldAlt />
                            </span>
                            <span className="ui-row__copy">
                                <span className="ui-row__title">{localizeWithFallback('usersettings.menu.soon.title', 'Altro in arrivo')}</span>
                                <span className="ui-row__desc">
                                    {localizeWithFallback('usersettings.menu.soon.desc', 'Autenticazione a due fattori e altro.')}
                                </span>
                            </span>
                        </div>
                    </>
                )}

                {section === 'password' && (
                    <div className="flex flex-col gap-[10px]" onKeyDown={submitOnEnter(submitPasswordChange)}>
                        {sectionHead(<FaKey />, localizeWithFallback('usersettings.menu.password.title', 'Reimposta password'))}

                        <div className="ui-alert ui-alert--info">
                            <FaInfoCircle size={12} />
                            <span>{LocalizeText('usersettings.password.hint', ['count'], [MIN_PASSWORD_LENGTH.toString()])}</span>
                        </div>

                        {passwordField(
                            localizeWithFallback('usersettings.field.current_password', 'Password attuale'),
                            currentPassword,
                            setCurrentPassword,
                            showCurrent,
                            () => setShowCurrent((prev) => !prev),
                            'current-password'
                        )}

                        <div className="ui-field">
                            {passwordField(
                                localizeWithFallback('usersettings.field.new_password', 'Nuova password'),
                                newPassword,
                                setNewPassword,
                                showNew,
                                () => setShowNew((prev) => !prev),
                                'new-password'
                            )}
                            {newPassword.length > 0 && (
                                <div className="ui-strength">
                                    <div className="ui-strength__track">
                                        <div className="ui-strength__fill" data-tone={strength.tone} style={{ width: `${(strength.score / 4) * 100}%` }} />
                                    </div>
                                    <span className="ui-strength__label">{strength.labelKey ? LocalizeText(strength.labelKey) : ''}</span>
                                </div>
                            )}
                        </div>

                        <label className="ui-field">
                            <span className="ui-field__label">{localizeWithFallback('usersettings.field.retype_password', 'Ripeti la nuova password')}</span>
                            <div className="ui-input-wrap">
                                <FaKey className="ui-input-wrap__icon" size={12} />
                                <input
                                    type={showNew ? 'text' : 'password'}
                                    className={`ui-input${confirmMismatch ? ' is-invalid' : ''}`}
                                    autoComplete="new-password"
                                    maxLength={MAX_PASSWORD_LENGTH}
                                    value={confirmPassword}
                                    onChange={(event) => setConfirmPassword(event.target.value)}
                                    disabled={submitting}
                                />
                                {confirmOk && <FaCheckCircle className="ui-input-wrap__icon ui-input-wrap__icon--ok" size={12} />}
                            </div>
                        </label>

                        {feedbackView}

                        {actions(
                            submitPasswordChange,
                            localizeWithFallback('usersettings.btn.save_password', 'Salva password'),
                            localizeWithFallback('usersettings.btn.saving', 'Salvataggio…')
                        )}
                    </div>
                )}

                {section === 'email' && (
                    <div className="flex flex-col gap-[10px]" onKeyDown={submitOnEnter(submitEmailChange)}>
                        {sectionHead(<FaEnvelope />, localizeWithFallback('usersettings.menu.email.title', 'Cambia email'))}

                        <div className="ui-alert ui-alert--info">
                            <FaInfoCircle size={12} />
                            <span>
                                {localizeWithFallback(
                                    'usersettings.email.hint',
                                    "Per sicurezza ti chiediamo di confermare la password attuale prima di cambiare l'email del tuo account."
                                )}
                            </span>
                        </div>

                        {passwordField(
                            localizeWithFallback('usersettings.field.current_password', 'Password attuale'),
                            emailCurrentPassword,
                            setEmailCurrentPassword,
                            showEmailPassword,
                            () => setShowEmailPassword((prev) => !prev),
                            'current-password'
                        )}

                        <label className="ui-field">
                            <span className="ui-field__label">{localizeWithFallback('usersettings.field.new_email', 'Nuovo indirizzo email')}</span>
                            <div className="ui-input-wrap">
                                <FaEnvelope className="ui-input-wrap__icon" size={12} />
                                <input
                                    type="email"
                                    className={`ui-input${emailInvalid ? ' is-invalid' : ''}`}
                                    autoComplete="email"
                                    inputMode="email"
                                    maxLength={MAX_EMAIL_LENGTH}
                                    value={newEmail}
                                    onChange={(event) => setNewEmail(event.target.value)}
                                    disabled={submitting}
                                    placeholder={localizeWithFallback('usersettings.email.placeholder', 'name@example.com')}
                                />
                                {newEmail.length > 0 && !emailInvalid && <FaCheckCircle className="ui-input-wrap__icon ui-input-wrap__icon--ok" size={12} />}
                            </div>
                        </label>

                        {feedbackView}

                        {actions(
                            submitEmailChange,
                            localizeWithFallback('usersettings.btn.save_email', 'Salva email'),
                            localizeWithFallback('usersettings.btn.saving', 'Salvataggio…')
                        )}
                    </div>
                )}

                {section === 'username' && (
                    <div className="flex flex-col gap-[10px]" onKeyDown={submitOnEnter(submitUsernameChange)}>
                        {sectionHead(<FaIdBadge />, localizeWithFallback('usersettings.menu.username.title', 'Cambia nome utente'))}

                        <div className="ui-alert ui-alert--warning">
                            <FaExclamationTriangle size={12} />
                            <span>
                                {localizeWithFallback(
                                    'usersettings.username.hint',
                                    'Cambiando nome verrai disconnesso e potrai rinominarti di nuovo solo dopo 30 giorni. Assicurati che i tuoi amici conoscano il tuo nuovo nome!'
                                )}
                            </span>
                        </div>

                        {passwordField(
                            localizeWithFallback('usersettings.field.current_password', 'Password attuale'),
                            usernameCurrentPassword,
                            setUsernameCurrentPassword,
                            showUsernamePassword,
                            () => setShowUsernamePassword((prev) => !prev),
                            'current-password'
                        )}

                        <label className="ui-field">
                            <span className="ui-field__label">{localizeWithFallback('usersettings.field.new_username', 'Nuovo nome utente')}</span>
                            <div className="ui-input-wrap">
                                <FaIdBadge className="ui-input-wrap__icon" size={12} />
                                <input
                                    type="text"
                                    className={`ui-input${usernameInvalid ? ' is-invalid' : ''}`}
                                    autoComplete="off"
                                    spellCheck={false}
                                    maxLength={MAX_USERNAME_LENGTH}
                                    value={newUsername}
                                    onChange={(event) => setNewUsername(event.target.value)}
                                    disabled={submitting}
                                    placeholder="NuovoNome"
                                />
                                {newUsername.length > 0 && !usernameInvalid && (
                                    <FaCheckCircle className="ui-input-wrap__icon ui-input-wrap__icon--ok" size={12} />
                                )}
                            </div>
                            <span className="ui-field__hint">
                                {LocalizeText('usersettings.username.rules', ['min', 'max'], [MIN_USERNAME_LENGTH.toString(), MAX_USERNAME_LENGTH.toString()])}
                            </span>
                        </label>

                        {feedbackView}

                        {actions(
                            submitUsernameChange,
                            localizeWithFallback('usersettings.btn.rename', 'Rinominami'),
                            localizeWithFallback('usersettings.btn.renaming', 'Rinomina…')
                        )}
                    </div>
                )}
            </NitroCardContentView>
        </NitroCardView>
    );
};
