import { FC, useState } from 'react';
import { LocalizeText, ReportState } from '../../../api';
import { Text } from '../../../common';
import { useHelp, useModTools } from '../../../hooks';

export const SelectTopicView: FC<{}> = (props) => {
    const [selectedCategory, setSelectedCategory] = useState(-1);
    const [selectedTopic, setSelectedTopic] = useState(-1);
    const { setActiveReport = null } = useHelp();
    const { cfhCategories = [] } = useModTools();

    const submitTopic = () => {
        if (selectedCategory < 0 || selectedTopic < 0) return;

        setActiveReport((prevValue) => {
            return {
                ...prevValue,
                cfhCategory: selectedCategory,
                cfhTopic: cfhCategories[selectedCategory].topics[selectedTopic].id,
                currentStep: ReportState.INPUT_REPORT_MESSAGE
            };
        });
    };

    const back = () => {
        if (selectedCategory >= 0) {
            setSelectedCategory(-1);
            setSelectedTopic(-1);
            return;
        }

        setActiveReport((prevValue) => {
            return { ...prevValue, currentStep: prevValue.currentStep - 1 };
        });
    };

    return (
        <>
            <div className="flex flex-col gap-1">
                <Text fontSize={4}>{LocalizeText('help.emergency.chat_report.subtitle')}</Text>
                <Text>{LocalizeText('help.cfh.pick.topic')}</Text>
            </div>
            <div className="nitro-help__list">
                {selectedCategory < 0 &&
                    cfhCategories.map((category, index) => (
                        <button key={category.name} type="button" className="ui-row ui-row--click" onClick={() => setSelectedCategory(index)}>
                            <span className="ui-row__copy">{LocalizeText(`help.cfh.reason.${category.name}`)}</span>
                        </button>
                    ))}
                {selectedCategory >= 0 &&
                    cfhCategories[selectedCategory].topics.map((topic, index) => (
                        <button
                            key={topic.id}
                            type="button"
                            className={`ui-row ui-row--click${selectedTopic === index ? ' is-active' : ''}`}
                            onClick={() => setSelectedTopic(index)}
                        >
                            <span className="ui-row__copy">{LocalizeText(`help.cfh.topic.${topic.id}`)}</span>
                        </button>
                    ))}
            </div>
            <div className="nitro-help__actions">
                <button type="button" className="ui-pill" onClick={back}>
                    {LocalizeText('generic.back')}
                </button>
                <button type="button" className="ui-pill ui-pill--accent" disabled={selectedTopic < 0} onClick={submitTopic}>
                    {LocalizeText('help.emergency.main.submit.button')}
                </button>
            </div>
        </>
    );
};
