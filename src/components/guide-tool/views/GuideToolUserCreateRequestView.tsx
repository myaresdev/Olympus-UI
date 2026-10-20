import { GuideSessionCreateMessageComposer } from '@olympus/renderer';
import { FC, useState } from 'react';
import { LocalizeText, SendMessageComposer } from '../../../api';

interface GuideToolUserCreateRequestViewProps {
    userRequest: string;
    setUserRequest: (value: string) => void;
}

const MIN_REQUEST_LENGTH: number = 15;
const MAX_REQUEST_LENGTH: number = 140;

export const GuideToolUserCreateRequestView: FC<GuideToolUserCreateRequestViewProps> = (props) => {
    const { userRequest = '', setUserRequest = null } = props;
    const [isPending, setIsPending] = useState<boolean>(false);

    const sendRequest = () => {
        setIsPending(true);
        SendMessageComposer(new GuideSessionCreateMessageComposer(1, userRequest));
    };

    return (
        <div className="nitro-guide-tool__form">
            <p className="ui-note">{LocalizeText('guide.help.request.user.create.help')}</p>
            <textarea
                className="ui-input nitro-guide-tool__textarea"
                maxLength={MAX_REQUEST_LENGTH}
                placeholder={LocalizeText('guide.help.request.user.create.input.help')}
                value={userRequest}
                onChange={(event) => setUserRequest(event.target.value)}
            ></textarea>
            <p className="ui-field__hint">
                {LocalizeText('help.cfh.input.min_length_hint', ['count', 'min'], [userRequest.length.toString(), MIN_REQUEST_LENGTH.toString()])}
            </p>
            <button
                type="button"
                className="ui-pill ui-pill--accent ui-pill--wide"
                disabled={userRequest.length < MIN_REQUEST_LENGTH || isPending}
                onClick={sendRequest}
            >
                {LocalizeText(isPending ? 'guide.help.request.user.pending.title' : 'guide.help.request.user.create.input.button')}
            </button>
        </div>
    );
};
