import { FC, useRef, useState } from 'react';
import { ipHeaderChoices, type SetupState, setupText, testWebSocket } from '../../api/setup';
import { type SetupCheck, SetupCheckedField } from './SetupCheckedField';

interface SetupEmulatorStepProps {
    state: SetupState;
    socketUrl: string;
    ipHeader: string;
    onChange: (socketUrl: string) => void;
    onIpHeaderChange: (ipHeader: string) => void;
}

export const SetupEmulatorStep: FC<SetupEmulatorStepProps> = ({ state, socketUrl, ipHeader, onChange, onIpHeaderChange }) => {
    const [testing, setTesting] = useState(false);
    const [result, setResult] = useState<SetupCheck>(null);
    const request = useRef(0);

    const runTest = async () => {
        request.current += 1;

        const current = request.current;

        setTesting(true);
        setResult(null);

        const reachable = await testWebSocket(socketUrl.trim());

        // The address was edited while the answer was on its way: it is about another address.
        if (current !== request.current) return;

        setResult(
            reachable
                ? { ok: true, text: setupText('setup.status.ok') }
                : { ok: false, text: setupText('setup.status.fail'), error: setupText('setup.emulator.test.fail') }
        );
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
            </dl>
            <SetupCheckedField
                id="setup-socket-url"
                label={setupText('setup.emulator.socket.label')}
                hint={setupText('setup.emulator.socket.hint')}
                value={socketUrl}
                check={result}
                action={setupText(testing ? 'setup.emulator.testing' : 'setup.emulator.test')}
                busy={testing}
                onChange={(value) => {
                    request.current += 1;
                    setTesting(false);
                    setResult(null);
                    onChange(value);
                }}
                onCheck={() => void runTest()}
            />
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
