import { FC } from 'react';
import { FaRedo } from 'react-icons/fa';
import { type EmulatorUnreachable, setupText } from '../../api/setup';
import { LoadingScene } from '../loading/LoadingScene';

interface EmulatorUnreachableViewProps {
    problem: EmulatorUnreachable;
}

const CHECKS = [1, 2, 3] as const;

export const EmulatorUnreachableView: FC<EmulatorUnreachableViewProps> = ({ problem }) => {
    const kind = problem.kind;

    return (
        <div className="setup-page setup-down">
            <div className="setup-side__scene nitro-loading" aria-hidden="true">
                <LoadingScene />
            </div>
            <main className="setup-down__content">
                <p className="setup-eyebrow">{setupText('down.eyebrow')}</p>
                <h1 className="setup-heading">{setupText(`down.${kind}.title`)}</h1>
                <p className="setup-lead">{setupText(`down.${kind}.lead`)}</p>
                <dl className="setup-facts">
                    <div className="setup-fact">
                        <dt>{setupText('down.address')}</dt>
                        <dd className="setup-mono">{problem.url || '—'}</dd>
                    </div>
                    <div className="setup-fact">
                        <dt>{setupText('down.error')}</dt>
                        <dd className="setup-mono">{problem.error || setupText('down.error.none')}</dd>
                    </div>
                </dl>
                <div className="setup-down__checks">
                    <span className="setup-down__checks-title">{setupText('down.checks')}</span>
                    <ol className="setup-checklist">
                        {CHECKS.map((index) => (
                            <li key={index}>{setupText(`down.${kind}.check.${index}`)}</li>
                        ))}
                    </ol>
                </div>
                <div className="setup-actions">
                    <button type="button" className="setup-btn setup-btn--primary" onClick={() => window.location.reload()}>
                        <FaRedo />
                        {setupText('down.retry')}
                    </button>
                </div>
            </main>
        </div>
    );
};
