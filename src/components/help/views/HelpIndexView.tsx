import { GetCfhStatusMessageComposer } from '@olympus/renderer';
import { FC } from 'react';
import { FaArrowRight, FaChevronRight, FaHandsHelping, FaUserShield } from 'react-icons/fa';
import { CreateLinkEvent, DispatchUiEvent, GetConfigurationValue, LocalizeText, ReportState, ReportType, SendMessageComposer } from '../../../api';
import helpDuck from '../../../assets/images/help/help-duck.png';
import { GuideToolEvent } from '../../../events';
import { useHelp } from '../../../hooks';

export const HelpIndexView: FC<{}> = (props) => {
    const { setActiveReport = null } = useHelp();

    const onReportClick = () => {
        setActiveReport((prevValue) => {
            const currentStep = ReportState.SELECT_USER;
            const reportType = ReportType.BULLY;

            return { ...prevValue, currentStep, reportType };
        });
    };

    return (
        <>
            <div className="ui-pane nitro-help__intro">
                <img src={helpDuck} alt="" className="nitro-help__duck" />
                <div className="ui-brand__copy">
                    <span className="ui-pane__title">{LocalizeText('help.main.frame.title')}</span>
                    <span className="ui-note">{LocalizeText('help.main.frame.description')}</span>
                </div>
            </div>

            <button type="button" className="ui-row ui-row--click" onClick={onReportClick}>
                <span className="ui-row__icon ui-row__icon--accent">
                    <FaUserShield />
                </span>
                <span className="ui-row__copy">
                    <span className="ui-row__title">{LocalizeText('help.main.bully.subtitle')}</span>
                    <span className="ui-row__desc">{LocalizeText('help.main2.bully.description')}</span>
                </span>
                <FaChevronRight className="ui-row__chevron" />
            </button>
            <button
                type="button"
                className="ui-row ui-row--click"
                disabled={!GetConfigurationValue('guides.enabled')}
                onClick={() => DispatchUiEvent(new GuideToolEvent(GuideToolEvent.CREATE_HELP_REQUEST))}
            >
                <span className="ui-row__icon">
                    <FaHandsHelping />
                </span>
                <span className="ui-row__copy">
                    <span className="ui-row__title">{LocalizeText('help.main.help.title')}</span>
                    <span className="ui-row__desc">{LocalizeText('help.main2.question.description')}</span>
                </span>
                <FaChevronRight className="ui-row__chevron" />
            </button>

            <div className="nitro-help__links">
                <button type="button" className="ui-link" onClick={() => CreateLinkEvent('habbopages/help')}>
                    <FaArrowRight />
                    {LocalizeText('help.main.faq.link.text')}
                </button>
                <button type="button" className="ui-link" onClick={() => SendMessageComposer(new GetCfhStatusMessageComposer(false))}>
                    <FaArrowRight />
                    {LocalizeText('help.main.my.sanction.status')}
                </button>
                <button type="button" className="ui-link" onClick={() => SendMessageComposer(new GetCfhStatusMessageComposer(true))}>
                    <FaArrowRight />
                    {LocalizeText('help.main.my.reports.status')}
                </button>
            </div>
        </>
    );
};
