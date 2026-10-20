import { GuideSessionFeedbackMessageComposer } from '@olympus/renderer';
import { FC } from 'react';
import { LocalizeText, SendMessageComposer } from '../../../api';

interface GuideToolUserFeedbackViewProps {
    userName: string;
}

export const GuideToolUserFeedbackView: FC<GuideToolUserFeedbackViewProps> = (props) => {
    const { userName = null } = props;

    const giveFeedback = (recommend: boolean) => SendMessageComposer(new GuideSessionFeedbackMessageComposer(recommend));

    return (
        <div className="nitro-guide-tool__form">
            <div className="ui-pane">
                <span className="ui-pane__title">{userName}</span>
                <span className="ui-eyebrow">{LocalizeText('guide.help.request.user.feedback.guide.desc')}</span>
            </div>
            <div className="ui-pane">
                <span className="ui-pane__title">{LocalizeText('guide.help.request.user.feedback.closed.title')}</span>
                <p className="ui-note">{LocalizeText('guide.help.request.user.feedback.closed.desc')}</p>
            </div>
            {userName && userName.length > 0 && (
                <div className="ui-pane">
                    <span className="ui-pane__title">{LocalizeText('guide.help.request.user.feedback.question')}</span>
                    <div className="ui-pill-row ui-pill-row--grid ui-pill-row--grid-2">
                        <button type="button" className="ui-pill ui-pill--accent" onClick={() => giveFeedback(true)}>
                            {LocalizeText('guide.help.request.user.feedback.positive.button')}
                        </button>
                        <button type="button" className="ui-pill" onClick={() => giveFeedback(false)}>
                            {LocalizeText('guide.help.request.user.feedback.negative.button')}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
