import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatInputModeSwitch } from './ChatInputModeSwitch';

afterEach(cleanup);

describe('chat mode switch', () => {
    it('renders the three modes as radios, each with its icon and a label the CSS can hide on a phone', () => {
        const onChange = vi.fn();

        render(<ChatInputModeSwitch mode="speak" onChange={onChange} />);

        const radios = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="radio"]'));

        expect(radios.map((radio) => radio.getAttribute('aria-label'))).toEqual(['Parla', 'Sussurra', 'Urla']);
        expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);
        for (const radio of radios) {
            expect(radio.querySelector('svg.swf-chat-mode-icon')).not.toBeNull();
            expect(radio.querySelector('.swf-chat-mode-label').textContent).toBe(radio.getAttribute('aria-label'));
        }

        fireEvent.click(radios[2]);
        expect(onChange).toHaveBeenCalledWith('shout');
    });
});
