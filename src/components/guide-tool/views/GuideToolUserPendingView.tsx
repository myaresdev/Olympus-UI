import { GuideSessionRequesterCancelsMessageComposer } from '@olympus/renderer';
import { FC } from 'react';
import { LocalizeText, SendMessageComposer } from '../../../api';

interface GuideToolUserPendingViewProps {
    helpRequestDescription: string;
    helpRequestAverageTime: number;
}

export const GuideToolUserPendingView: FC<GuideToolUserPendingViewProps> = (props) => {
    const { helpRequestDescription = null, helpRequestAverageTime = 0 } = props;

    const cancelRequest = () => SendMessageComposer(new GuideSessionRequesterCancelsMessageComposer());

    return (
        <div className="nitro-guide-tool__form">
            <div className="ui-pane">
                <span className="ui-pane__title">{LocalizeText('guide.help.request.guide.accept.request.title')}</span>
                <span className="ui-eyebrow">{LocalizeText('guide.help.request.type.1')}</span>
                <p className="ui-note nitro-guide-tool__request">{helpRequestDescription}</p>
            </div>
            <div className="ui-pane">
                <span className="ui-pane__title">{LocalizeText('guide.help.request.user.pending.info.title')}</span>
                <p className="ui-note">{LocalizeText('guide.help.request.user.pending.info.message')}</p>
                <p className="ui-note">{LocalizeText('guide.help.request.user.pending.info.waiting', ['waitingtime'], [helpRequestAverageTime.toString()])}</p>
            </div>
            <button type="button" className="ui-pill ui-pill--danger ui-pill--wide" onClick={cancelRequest}>
                {LocalizeText('guide.help.request.user.pending.cancel.button')}
            </button>
        </div>
    );
};
