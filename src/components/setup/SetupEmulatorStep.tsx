import { FC, useState } from 'react';
import { ipHeaderChoices, type SetupState, setupText, testWebSocket } from '../../api/setup';
import { SetupProbeRow } from './SetupProbeRow';

interface SetupEmulatorStepProps {
    state: SetupState;
    socketUrl: string;
    ipHeader: string;
    onChange: (socketUrl: string) => void;
    onIpHeaderChange: (ipHeader: string) => void;
}

export const SetupEmulatorStep: FC<SetupEmulatorStepProps> = ({ state, socketUrl, ipHeader, onChange, onIpHeaderChange }) => {
    const [testing, setTesting] = useState(false);
    const [result, setResult] = useState<boolean | null>(null);

    const runTest = async () => {
        setTesting(true);
        setResult(null);
        setResult(await testWebSocket(socketUrl.trim()));
        setTesting(false);
    };

    const seenHeaders = state.proxy?.['ip.headers.seen'] ?? [];

    return (
        <>
            <dl className="setup-facts">
                <div className="setup-fact">
                    <dt>{setupText('setup.step.emulator')}</dt>
                    <dd>{state.emulator.version}</dd>
                </div>
                <div className="setup-fact">
                    <dt>WebSocket</dt>
                    <dd>{`${state.emulator.tls ? 'wss' : 'ws'} · ${setupText('setup.fact.port', { port: state.emulator['ws.port'] })}`}</dd>
                </div>
                <SetupProbeRow
                    label={setupText('setup.tile.connection')}
                    status={result === null ? 'idle' : result ? 'ok' : 'fail'}
                    text={setupText(result === null ? 'setup.status.untested' : result ? 'setup.status.ok' : 'setup.status.fail')}
                    action={testing ? setupText('setup.emulator.testing') : setupText('setup.emulator.test')}
                    disabled={testing || !socketUrl.trim()}
                    onAction={() => void runTest()}
                />
            </dl>
            <div className="setup-field">
                <label htmlFor="setup-socket-url">{setupText('setup.emulator.socket.label')}</label>
                <input
                    id="setup-socket-url"
                    className="setup-input setup-input--mono"
                    type="text"
                    spellCheck={false}
                    value={socketUrl}
                    onChange={(event) => {
                        setResult(null);
                        onChange(event.target.value);
                    }}
                />
                <span className="setup-hint">{setupText('setup.emulator.socket.hint')}</span>
            </div>
            {result === false && <div className="setup-alert setup-alert--error">{setupText('setup.emulator.test.fail')}</div>}
            {state.proxy && (
                <div className="setup-field">
                    <label htmlFor="setup-ip-header">{setupText('setup.proxy.ip.label')}</label>
                    <select id="setup-ip-header" className="setup-input" value={ipHeader} onChange={(event) => onIpHeaderChange(event.target.value)}>
                        <option value="">{setupText('setup.proxy.ip.direct')}</option>
                        {ipHeaderChoices(ipHeader).map((header) => (
                            <option key={header} value={header}>
                                {seenHeaders.includes(header) ? setupText('setup.proxy.ip.seen', { header }) : header}
                            </option>
                        ))}
                    </select>
                    <span className="setup-hint">{setupText('setup.proxy.ip.hint')}</span>
                </div>
            )}
        </>
    );
};
