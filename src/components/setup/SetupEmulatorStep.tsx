import { FC, useState } from 'react';
import { FaExclamationTriangle, FaPlug, FaServer } from 'react-icons/fa';
import { type SetupState, setupText, testWebSocket } from '../../api/setup';
import { SetupStatusTile } from './SetupStatusTile';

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
            <div className="ui-tile-grid ui-tile-grid--2">
                <div className="ui-tile">
                    <span className="ui-tile__meta">
                        <FaServer /> {setupText('setup.step.emulator')}
                    </span>
                    <span className="ui-tile__name">{state.emulator.version}</span>
                    <span className="ui-tile__meta">{setupText('setup.tile.ws.port', { port: state.emulator['ws.port'] })}</span>
                </div>
                <SetupStatusTile
                    icon={<FaPlug />}
                    label={setupText('setup.tile.connection')}
                    status={result === null ? 'idle' : result ? 'ok' : 'fail'}
                    text={setupText(result === null ? 'setup.status.untested' : result ? 'setup.status.ok' : 'setup.status.fail')}
                    action={testing ? setupText('setup.emulator.testing') : setupText('setup.emulator.test')}
                    disabled={testing || !socketUrl.trim()}
                    onAction={() => void runTest()}
                />
            </div>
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
            {result === false && (
                <div className="ui-alert ui-alert--error">
                    <FaExclamationTriangle />
                    <span>{setupText('setup.emulator.test.fail')}</span>
                </div>
            )}
        </>
    );
};
