import { FC, useState } from 'react';
import { type SetupState, setupText, testWebSocket } from '../../api/setup';

interface SetupEmulatorStepProps {
    state: SetupState;
    socketUrl: string;
    onChange: (socketUrl: string) => void;
}

export const SetupEmulatorStep: FC<SetupEmulatorStepProps> = ({ state, socketUrl, onChange }) => {
    const [testing, setTesting] = useState(false);
    const [result, setResult] = useState<boolean | null>(null);

    const runTest = async () => {
        setTesting(true);
        setResult(null);
        setResult(await testWebSocket(socketUrl.trim()));
        setTesting(false);
    };

    return (
        <>
            <div className="setup-note">{setupText('setup.emulator.version', { version: state.emulator.version, port: state.emulator['ws.port'] })}</div>
            <div className="field">
                <label htmlFor="setup-socket-url">{setupText('setup.emulator.socket.label')}</label>
                <input
                    id="setup-socket-url"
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
            <div className="setup-actions">
                <button type="button" className="setup-secondary" onClick={() => void runTest()} disabled={testing || !socketUrl.trim()}>
                    {testing ? setupText('setup.emulator.testing') : setupText('setup.emulator.test')}
                </button>
            </div>
            {result === true && <div className="info-line">{setupText('setup.emulator.test.ok')}</div>}
            {result === false && <div className="error-line">{setupText('setup.emulator.test.fail')}</div>}
        </>
    );
};
