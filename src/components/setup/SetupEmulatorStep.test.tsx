import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type SetupState, setupText } from '../../api/setup';
import { SetupEmulatorStep } from './SetupEmulatorStep';

const testWebSocket = vi.fn();

vi.mock('../../api/setup', async () => {
    const actual = await vi.importActual<typeof import('../../api/setup')>('../../api/setup');

    return { ...actual, testWebSocket: (url: string) => testWebSocket(url) };
});

afterEach(() => {
    cleanup();
    testWebSocket.mockReset();
});

const state: SetupState = {
    completed: false,
    writable: true,
    loopback: false,
    discovered: {
        'base.url': 'https://hotel.example.com:8088',
        'site.url': 'https://hotel.example.com',
        'assets.url': 'https://hotel.example.com/nitro-assets',
        renderer: {},
        ui: {}
    },
    auth: { required: false, 'min.rank': 7, account: null },
    emulator: { version: '3.5.5', 'ws.port': 2096, tls: true },
    assets: { present: false },
    ui: { 'configuration.dir': '/opt/arcturus/plugins/olympus-ui' }
};

const renderStep = (stepState: SetupState, ipHeader = '') => {
    const onIpHeaderChange = vi.fn();

    render(
        <SetupEmulatorStep
            state={stepState}
            socketUrl="wss://hotel.example.com:2096"
            ipHeader={ipHeader}
            onChange={vi.fn()}
            onIpHeaderChange={onIpHeaderChange}
        />
    );

    return onIpHeaderChange;
};

describe('SetupEmulatorStep connection', () => {
    it('reports an emulator that answers next to the address', async () => {
        testWebSocket.mockResolvedValue(true);
        renderStep(state);

        fireEvent.click(screen.getByRole('button', { name: setupText('setup.emulator.test') }));

        expect(await screen.findByText(setupText('setup.status.ok'))).toBeInTheDocument();
        expect(testWebSocket).toHaveBeenCalledWith('wss://hotel.example.com:2096');
        expect(screen.getByText(setupText('setup.emulator.socket.hint'))).toBeInTheDocument();
    });

    it('explains a missing answer in place of the hint', async () => {
        testWebSocket.mockResolvedValue(false);
        renderStep(state);

        fireEvent.click(screen.getByRole('button', { name: setupText('setup.emulator.test') }));

        expect(await screen.findByText(setupText('setup.emulator.test.fail'))).toBeInTheDocument();
        expect(screen.getByText(setupText('setup.status.fail'))).toBeInTheDocument();
        expect(screen.queryByText(setupText('setup.emulator.socket.hint'))).toBeNull();
    });

    it('drops an answer that arrives after the address was edited', async () => {
        let answer: (reachable: boolean) => void = () => {};

        testWebSocket.mockReturnValue(
            new Promise<boolean>((resolve) => {
                answer = resolve;
            })
        );
        renderStep(state);

        fireEvent.click(screen.getByRole('button', { name: setupText('setup.emulator.test') }));
        fireEvent.change(screen.getByLabelText(setupText('setup.emulator.socket.label')), { target: { value: 'wss://other.example.com:2096' } });

        await act(async () => answer(true));

        expect(screen.queryByText(setupText('setup.status.ok'))).toBeNull();
        expect(screen.getByRole('button', { name: setupText('setup.emulator.test') })).toBeEnabled();
    });
});

describe('SetupEmulatorStep player address', () => {
    const proxied: SetupState = { ...state, proxy: { 'ip.header': '', 'ip.headers.seen': ['CF-Connecting-IP'], 'public.url': '' } };

    it('marks the header found on the request and stores the chosen one', () => {
        const onIpHeaderChange = renderStep(proxied, 'CF-Connecting-IP');
        const field = screen.getByLabelText(setupText('setup.proxy.ip.label'));

        expect(field).toHaveValue('CF-Connecting-IP');
        expect(screen.getByText(setupText('setup.proxy.ip.seen', { header: 'CF-Connecting-IP' }))).toBeInTheDocument();
        expect(screen.getByText('X-Real-IP')).toBeInTheDocument();

        fireEvent.change(field, { target: { value: '' } });

        expect(onIpHeaderChange).toHaveBeenCalledWith('');
    });

    it('keeps a custom header already in use among the choices', () => {
        renderStep(proxied, 'Fly-Client-IP');

        expect(screen.getByLabelText(setupText('setup.proxy.ip.label'))).toHaveValue('Fly-Client-IP');
    });

    it('does not ask a plugin that cannot store it', () => {
        renderStep(state);

        expect(screen.queryByLabelText(setupText('setup.proxy.ip.label'))).toBeNull();
    });
});
