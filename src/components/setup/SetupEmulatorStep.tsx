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
            <p className="ui-note">{setupText('setup.emulator.version', { version: state.emulator.version, port: state.emulator['ws.port'] })}</p>
            <div className="ui-field">
                <label className="ui-field__label" htmlFor="setup-socket-url">
                    {setupText('setup.emulator.socket.label')}
                </label>
                <input
                    id="setup-socket-url"
                    className="ui-input"
                    type="text"
                    spellCheck={false}
                    value={socketUrl}
                    onChange={(event) => {
                        setResult(null);
                        onChange(event.target.value);
                    }}
                />
                <span className="ui-note">{setupText('setup.emulator.socket.hint')}</span>
            </div>
            <div className="ui-actions">
                <button type="button" className="ui-pill ui-pill--sm" onClick={() => void runTest()} disabled={testing || !socketUrl.trim()}>
                    {testing ? setupText('setup.emulator.testing') : setupText('setup.emulator.test')}
                </button>
            </div>
            {result === true && <div className="ui-alert ui-alert--success">{setupText('setup.emulator.test.ok')}</div>}
            {result === false && <div className="ui-alert ui-alert--error">{setupText('setup.emulator.test.fail')}</div>}
        </>
    );
};
