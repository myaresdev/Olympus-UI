import { FC, useState } from 'react';
import { LocalizeText, ReportState, ReportType } from '../../../api';
import { Text } from '../../../common';
import { useHelp } from '../../../hooks';

const MIN_MESSAGE_LENGTH = 15;

export const DescribeReportView: FC<{}> = (props) => {
    const [message, setMessage] = useState('');
    const { activeReport = null, setActiveReport = null } = useHelp();

    const submitMessage = () => {
        if (message.length < MIN_MESSAGE_LENGTH) return;

        setActiveReport((prevValue) => {
            const currentStep = ReportState.REPORT_SUMMARY;

            return { ...prevValue, message, currentStep };
        });
    };

    const back = () => {
        setActiveReport((prevValue) => {
            return { ...prevValue, currentStep: prevValue.currentStep - 1 };
        });
    };

    return (
        <>
            <div className="flex flex-col gap-1">
                <Text fontSize={4}>{LocalizeText('help.emergency.chat_report.subtitle')}</Text>
                <Text>{LocalizeText('help.cfh.input.text')}</Text>
            </div>
            <textarea className="ui-input nitro-help__textarea" value={message} onChange={(event) => setMessage(event.target.value)} />
            <p className="ui-field__hint">
                {LocalizeText('help.cfh.input.min_length_hint', ['count', 'min'], [message.length.toString(), MIN_MESSAGE_LENGTH.toString()])}
            </p>
            <div className="nitro-help__actions">
                <button
                    type="button"
                    className="ui-pill"
                    disabled={!(activeReport.reportType === ReportType.BULLY || activeReport.reportType === ReportType.EMERGENCY)}
                    onClick={back}
                >
                    {LocalizeText('generic.back')}
                </button>
                <button type="button" className="ui-pill ui-pill--accent" disabled={message.length < MIN_MESSAGE_LENGTH} onClick={submitMessage}>
                    {LocalizeText('help.emergency.main.submit.button')}
                </button>
            </div>
        </>
    );
};
