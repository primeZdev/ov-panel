import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '../services/api';
import { AlertIcon, CheckCircleIcon, RefreshIcon, SaveIcon } from '../components/ui/Icons';
import { useConfirm } from '../components/ui/feedback-context';
import './PanelSettings.css';

const secretFields = ['ADMIN_PASSWORD'];
const fieldGroups = [
    {
        title: 'envGroupAdmin',
        fields: [
            { key: 'ADMIN_USERNAME', type: 'text' },
            { key: 'ADMIN_PASSWORD', type: 'password' },
        ],
    },
    {
        title: 'envGroupServer',
        fields: [
            { key: 'HOST', type: 'text' },
            { key: 'PORT', type: 'number', min: 1, max: 65535 },
            { key: 'URLPATH', type: 'text' },
            { key: 'DOC', type: 'checkbox' },
            { key: 'SSL_KEYFILE', type: 'text' },
            { key: 'SSL_CERTFILE', type: 'text' },
        ],
    },
    {
        title: 'envGroupSubscription',
        fields: [
            { key: 'SUBSCRIPTION_URL_PREFIX', type: 'text' },
            { key: 'SUBSCRIPTION_PATH', type: 'text' },
        ],
    },
];

const PanelSettings = () => {
    const { t } = useTranslation();
    const confirm = useConfirm();
    const [values, setValues] = useState(null);
    const originalValues = useRef(null);
    const [activeGroupIndex, setActiveGroupIndex] = useState(0);
    const [tabContentHeight, setTabContentHeight] = useState('auto');
    const tabContentRef = useRef(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [saveMessage, setSaveMessage] = useState('');
    const [saveError, setSaveError] = useState('');

    useEffect(() => {
        const loadSettings = async () => {
            try {
                const response = await apiClient.get('/server/env-settings');
                if (response.data.success) {
                    setValues(response.data.data);
                    originalValues.current = response.data.data;
                }
                else setSaveError(response.data.msg || t('envLoadFailed'));
            } catch (error) {
                setSaveError(error.response?.data?.detail || t('envLoadFailed'));
            } finally {
                setIsLoading(false);
            }
        };
        loadSettings();
    }, [t]);

    useLayoutEffect(() => {
        if (tabContentRef.current) {
            setTabContentHeight(`${tabContentRef.current.scrollHeight}px`);
        }
    }, [activeGroupIndex, values]);

    const updateValue = (key, value) => {
        setValues((current) => ({ ...current, [key]: value }));
        setSaveMessage('');
        setSaveError('');
    };

    const handleSave = async (event) => {
        event.preventDefault();
        const ok = await confirm({
            title: t('panelSettings'),
            message: t('envRestartConfirm'),
            confirmLabel: t('envSaveAndRestart'),
            cancelLabel: t('cancelButton'),
        });
        if (!ok) return;

        const payload = {};
        Object.entries(values).forEach(([key, value]) => {
            if (key.endsWith('_is_set')) return;
            if (secretFields.includes(key) && !value) return;
            if (value !== originalValues.current?.[key]) payload[key] = value;
        });

        if (Object.keys(payload).length === 0) {
            setSaveMessage(t('envNoChanges'));
            return;
        }

        setIsSaving(true);
        setSaveMessage('');
        setSaveError('');
        try {
            const response = await apiClient.put('/server/env-settings', payload);
            if (response.data.success) {
                originalValues.current = {
                    ...originalValues.current,
                    ...payload,
                    ...(Object.hasOwn(payload, 'URLPATH') ? { VITE_URLPATH: payload.URLPATH } : {}),
                };
                setSaveMessage(response.data.data?.restart_requested
                    ? t('envSaveSuccess')
                    : t('envSavedManualRestart'));
                setValues((current) => ({
                    ...current,
                    ADMIN_PASSWORD: '',
                    ADMIN_PASSWORD_is_set: current.ADMIN_PASSWORD ? true : current.ADMIN_PASSWORD_is_set,
                }));
            } else {
                setSaveError(response.data.msg || t('envSaveFailed'));
            }
        } catch (error) {
            setSaveError(error.response?.data?.detail || t('envSaveFailed'));
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <div className="view panel-settings-view">
                <div className="loading-block">
                    <span className="spinner" aria-hidden="true" />
                    <span>{t('loading')}</span>
                </div>
            </div>
        );
    }

    return (
        <div className="view panel-settings-view">
            <div className="view-header">
                <div className="view-heading">
                    <h1 className="view-title">{t('panelSettings')}</h1>
                    <p className="view-subtitle">{t('panelSettingsDescription')}</p>
                </div>
            </div>

            <div className="env-notice" role="note">
                <AlertIcon size={18} aria-hidden="true" />
                <p>{t('envRestartNotice')}</p>
            </div>

            {saveMessage && (
                <div className="env-feedback env-feedback-success" role="status">
                    <CheckCircleIcon size={18} aria-hidden="true" />
                    <span>{saveMessage}</span>
                </div>
            )}
            {saveError && (
                <div className="env-feedback env-feedback-error" role="alert">
                    <AlertIcon size={18} aria-hidden="true" />
                    <span>{saveError}</span>
                </div>
            )}

            {values && (
                <form onSubmit={handleSave}>
                    <section className="env-settings-card">
                        <div className="env-settings-tabs" role="tablist" aria-label={t('panelSettings')}>
                            {fieldGroups.map((group, index) => (
                                <button
                                    type="button"
                                    role="tab"
                                    id={`env-tab-${index}`}
                                    aria-selected={activeGroupIndex === index}
                                    aria-controls="env-tab-panel"
                                    className={`env-settings-tab ${activeGroupIndex === index ? 'active' : ''}`}
                                    key={group.title}
                                    onClick={() => setActiveGroupIndex(index)}
                                >
                                    {t(group.title)}
                                </button>
                            ))}
                        </div>
                        <div
                            className="env-settings-tab-viewport"
                            style={{ height: tabContentHeight }}
                        >
                            <div
                                className="env-settings-tab-content"
                                ref={tabContentRef}
                                role="tabpanel"
                                id="env-tab-panel"
                                aria-labelledby={`env-tab-${activeGroupIndex}`}
                            >
                                <div className="env-fields">
                                    {fieldGroups[activeGroupIndex].fields.map((field) => (
                                        <div className={`env-field ${field.type === 'checkbox' ? 'env-checkbox-field' : ''}`} key={field.key}>
                                            {field.type === 'checkbox' ? (
                                                <label className="env-checkbox-label">
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(values[field.key])}
                                                        onChange={(event) => updateValue(field.key, event.target.checked)}
                                                    />
                                                    <span>{t(`envField_${field.key}`)}</span>
                                                </label>
                                            ) : (
                                                <>
                                                    <label htmlFor={`env-${field.key}`}>{t(`envField_${field.key}`)}</label>
                                                    <input
                                                        id={`env-${field.key}`}
                                                        type={field.type}
                                                        min={field.min}
                                                        max={field.max}
                                                        value={values[field.key] ?? ''}
                                                        placeholder={secretFields.includes(field.key)
                                                            ? (values[`${field.key}_is_set`] ? t('envSecretSetPlaceholder') : t('envSecretEmptyPlaceholder'))
                                                            : ''}
                                                        onChange={(event) => updateValue(field.key, field.type === 'number'
                                                            ? (event.target.value === '' ? '' : Number(event.target.value))
                                                            : event.target.value)}
                                                    />
                                                </>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </section>
                    <div className="env-settings-actions">
                        <button type="submit" className="btn btn-primary" disabled={isSaving || !values}>
                            {isSaving ? <RefreshIcon size={16} className="env-spin" aria-hidden="true" /> : <SaveIcon size={16} aria-hidden="true" />}
                            {isSaving ? t('envSaving') : t('envSaveAndRestart')}
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
};

export default PanelSettings;
