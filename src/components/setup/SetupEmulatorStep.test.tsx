import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type SetupState, setupText } from '../../api/setup';
import { SetupEmulatorStep } from './SetupEmulatorStep';

afterEach(cleanup);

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
