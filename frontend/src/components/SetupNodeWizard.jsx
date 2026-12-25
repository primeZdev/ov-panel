import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '../services/api';
import LoadingButton from './LoadingButton';
import { AlertIcon, CloseIcon, ServerIcon } from './ui/Icons';
import { useToast } from './ui/feedback-context';

const INITIAL_FORM = {
    host: '',
    ssh_port: 22,
    username: 'root',
    password: '',
    expected_fingerprint: '',
    node_api_port: 9090,
    name: '',
    protocol: 'tcp',
    ovpn_port: 1194,
    tunnel_address: '',
};

const INSTALL_STAGES = ['ssh', 'preflight', 'system', 'dependencies', 'download', 'openvpn', 'service', 'health'];

const SetupNodeWizard = ({ onClose, onNodeCreated }) => {
    const { t } = useTranslation();
    const toast = useToast();
    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState(INITIAL_FORM);
    const [job, setJob] = useState(null);
    const [fingerprintVerified, setFingerprintVerified] = useState(false);
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const pollTimer = useRef(null);
    const pollInFlight = useRef(false);
    const isSecureContext = window.location.protocol === 'https:';

    const handleChange = (event) => {
        const { name, value } = event.target;
        setFormData((previous) => ({ ...previous, [name]: value }));
    };

    useEffect(() => () => window.clearInterval(pollTimer.current), []);

    const inspectHost = async () => {
        setError('');
        setIsLoading(true);
        try {
            const response = await apiClient.post('/nodes/setup/inspect', {
                host: formData.host.trim(),
                ssh_port: Number(formData.ssh_port),
            });
            setFormData((previous) => ({ ...previous, expected_fingerprint: response.data.data.fingerprint }));
            setFingerprintVerified(false);
            setStep(2);
        } catch (requestError) {
            setError(requestError.response?.data?.detail || t('setupInspectFailed'));
        } finally {
            setIsLoading(false);
        }
    };

    const pollJob = async (jobId) => {
        if (pollInFlight.current) return;
        pollInFlight.current = true;
        try {
            const response = await apiClient.get(`/nodes/setup/${jobId}`);
            const nextJob = response.data.data;
            setJob((previous) => previous && previous.progress >= nextJob.progress
                ? { ...nextJob, progress: previous.progress, stage: previous.stage, message: previous.message }
                : nextJob);
            if (nextJob.status === 'awaiting_settings') {
                window.clearInterval(pollTimer.current);
                setStep(4);
                return;
            }
            if (nextJob.status === 'failed') {
                window.clearInterval(pollTimer.current);
                setError(nextJob.message);
                setStep(3);
            }
        } catch (requestError) {
            window.clearInterval(pollTimer.current);
            setError(requestError.response?.data?.detail || t('setupPollFailed'));
            setStep(3);
        } finally {
            pollInFlight.current = false;
        }
    };

    const startInstall = async (event) => {
        event.preventDefault();
        setError('');
        setIsLoading(true);
        try {
            const response = await apiClient.post('/nodes/setup', {
                host: formData.host.trim(),
                ssh_port: Number(formData.ssh_port),
                username: formData.username.trim(),
                password: formData.password,
                expected_fingerprint: formData.expected_fingerprint,
                node_api_port: Number(formData.node_api_port),
            });
            setJob({ status: 'running', progress: 1, stage: 'queued', message: t('setupQueued') });
            setStep(3);
            const jobId = response.data.data.job_id;
            pollTimer.current = window.setInterval(() => pollJob(jobId), 1500);
            await pollJob(jobId);
        } catch (requestError) {
            setError(requestError.response?.data?.detail || t('setupStartFailed'));
        } finally {
            setIsLoading(false);
            setFormData((previous) => ({ ...previous, password: '' }));
        }
    };

    const finishSetup = async (event) => {
        event.preventDefault();
        setError('');
        setIsLoading(true);
        try {
            await apiClient.post(`/nodes/setup/${job.id}/finish`, {
                name: formData.name.trim(),
                protocol: formData.protocol,
                ovpn_port: Number(formData.ovpn_port),
                tunnel_address: formData.tunnel_address.trim() || null,
            });
            toast.success(t('nodeCreatedSuccess'));
            onNodeCreated();
        } catch (requestError) {
            setError(requestError.response?.data?.detail || t('setupFinishFailed'));
        } finally {
            setIsLoading(false);
        }
    };

    const goBack = () => {
        setError('');
        if (step === 2) setStep(1);
        else if (step === 3 && job?.status === 'failed') setStep(2);
        else if (step === 4) setStep(3);
    };

    const canClose = step !== 3 || job?.status !== 'running';
    const activeStageIndex = Math.max(0, INSTALL_STAGES.indexOf(job?.stage));

    return (
        <div className="modal-overlay" onClick={(event) => event.target === event.currentTarget && canClose && onClose()}>
            <div className="modal setup-node-modal" role="dialog" aria-modal="true" aria-labelledby="setup-node-title" onClick={(event) => event.stopPropagation()}>
                <div className="modal-header">
                    <div className="modal-heading">
                        <span className="modal-heading-icon" aria-hidden="true"><ServerIcon size={18} /></span>
                        <span className="modal-heading-text">
                            <h3 id="setup-node-title">{t('setupNodeTitle')}</h3>
                            <span className="modal-heading-sub">{t('setupNodeStep', { current: step })}</span>
                        </span>
                    </div>
                    <button type="button" onClick={onClose} className="modal-close" aria-label={t('cancelButton')} disabled={!canClose}>
                        <CloseIcon size={18} />
                    </button>
                </div>

                {step === 1 && (
                    <form onSubmit={(event) => { event.preventDefault(); inspectHost(); }}>
                        <div className="modal-body">
                            <p>{t('setupSshIntro')}</p>
                            <div className="form-grid-2">
                                <div className="field">
                                    <label className="field-label" htmlFor="setup-host">{t('setupHost')}</label>
                                    <input className="input mono" id="setup-host" name="host" value={formData.host} onChange={handleChange} dir="ltr" autoComplete="off" placeholder="203.0.113.10" required />
                                </div>
                                <div className="field">
                                    <label className="field-label" htmlFor="setup-ssh-port">{t('setupSshPort')}</label>
                                    <input className="input mono" type="number" id="setup-ssh-port" name="ssh_port" value={formData.ssh_port} onChange={handleChange} min="1" max="65535" required />
                                </div>
                            </div>
                            <div className="form-grid-2">
                                <div className="field">
                                    <label className="field-label" htmlFor="setup-username">{t('setupSshUsername')}</label>
                                    <input className="input mono" id="setup-username" name="username" value={formData.username} onChange={handleChange} dir="ltr" autoComplete="username" required />
                                </div>
                                <div className="field">
                                    <label className="field-label" htmlFor="setup-password">{t('setupSshPassword')}</label>
                                    <input className="input mono" type="password" id="setup-password" name="password" value={formData.password} onChange={handleChange} dir="ltr" autoComplete="new-password" required />
                                </div>
                            </div>
                            <div className="field">
                                <label className="field-label" htmlFor="setup-api-port">{t('setupApiPort')}</label>
                                <input className="input mono" type="number" id="setup-api-port" name="node_api_port" value={formData.node_api_port} onChange={handleChange} min="1" max="65535" required />
                            </div>
                            {!isSecureContext && <div className="notice warning" role="note"><AlertIcon size={16} /><span>{t('setupHttpsWarning')}</span></div>}
                            <p className="setup-install-source">
                                {t('setupInstallSource')}{' '}
                                <a href="https://github.com/primeZdev/ov-node" target="_blank" rel="noreferrer">
                                    https://github.com/primeZdev/ov-node
                                </a>
                            </p>
                            {formData.expected_fingerprint && (
                                <div className="setup-fingerprint">
                                    <strong>{t('setupVerifyFingerprint')}</strong>
                                    <code dir="ltr">{formData.expected_fingerprint}</code>
                                    <span>{t('setupFingerprintWarning')}</span>
                                </div>
                            )}
                            {error && <div className="notice danger" role="alert"><AlertIcon size={16} /><span>{error}</span></div>}
                        </div>
                        <div className="modal-footer">
                            <button type="button" onClick={onClose} className="btn btn-secondary">{t('cancelButton')}</button>
                            <LoadingButton isLoading={isLoading} type="submit" className="btn btn-primary">{t('inspectSshHost')}</LoadingButton>
                        </div>
                    </form>
                )}

                {step === 2 && (
                    <form onSubmit={startInstall}>
                        <div className="modal-body">
                            <p>{t('setupInstallConfirm', { host: formData.host })}</p>
                            <div className="setup-fingerprint">
                                <strong>{t('setupVerifyFingerprint')}</strong>
                                <code dir="ltr">{formData.expected_fingerprint}</code>
                                <span>{t('setupFingerprintWarning')}</span>
                            </div>
                            <label className="checkbox-row">
                                <input type="checkbox" checked={fingerprintVerified} onChange={(event) => setFingerprintVerified(event.target.checked)} />
                                <span>{t('setupFingerprintVerified')}</span>
                            </label>
                            <div className="setup-summary">
                                <span>{t('setupHost')}: <b dir="ltr">{formData.host}:{formData.ssh_port}</b></span>
                                <span>{t('setupSshUsername')}: <b dir="ltr">{formData.username}</b></span>
                                <span>{t('setupApiPort')}: <b dir="ltr">{formData.node_api_port}</b></span>
                            </div>
                            {error && <div className="notice danger" role="alert"><AlertIcon size={16} /><span>{error}</span></div>}
                        </div>
                        <div className="modal-footer">
                            <button type="button" onClick={goBack} className="btn btn-secondary" disabled={isLoading}>{t('previousStep')}</button>
                            <LoadingButton isLoading={isLoading} disabled={!fingerprintVerified} type="submit" className="btn btn-primary">{t('startNodeInstall')}</LoadingButton>
                        </div>
                    </form>
                )}

                {step === 3 && (
                    <div className="modal-body">
                        <div className="setup-progress-heading">
                            <div>
                                <strong>{job?.status === 'failed' ? t('setupInstallFailed') : t('setupInstalling')}</strong>
                                <span>{job?.message || t('setupQueued')}</span>
                            </div>
                            <strong className="setup-progress-percent">{job?.progress || 1}%</strong>
                        </div>
                        <div className="setup-progress-track" role="progressbar" aria-label={t('setupInstalling')} aria-valuemin="0" aria-valuemax="100" aria-valuenow={job?.progress || 1}>
                            <span style={{ width: `${job?.progress || 1}%` }} />
                        </div>
                        <ol className="setup-stage-list">
                            {INSTALL_STAGES.map((stage, index) => {
                                const complete = index < activeStageIndex || job?.status === 'awaiting_settings';
                                const active = index === activeStageIndex && job?.status === 'running';
                                return <li key={stage} className={complete ? 'complete' : active ? 'active' : ''}>{t(`setupStage_${stage}`)}</li>;
                            })}
                        </ol>
                        {job?.output && (
                            <details className="setup-output-details" open={job.status === 'failed'}>
                                <summary>{t('setupInstallerOutput')}</summary>
                                <pre dir="ltr">{job.output}</pre>
                            </details>
                        )}
                        {error && <div className="notice danger" role="alert"><AlertIcon size={16} /><span>{error}</span></div>}
                        <div className="notice warning" role="note"><AlertIcon size={16} /><span>{t('setupKeepOpen')}</span></div>
                        <div className="modal-footer">
                            {job?.status === 'failed' && <button type="button" onClick={goBack} className="btn btn-secondary">{t('previousStep')}</button>}
                            {job?.status !== 'running' && <button type="button" onClick={onClose} className="btn btn-primary">{t('closeButton')}</button>}
                        </div>
                    </div>
                )}

                {step === 4 && (
                    <form onSubmit={finishSetup}>
                        <div className="modal-body">
                            {isLoading ? (
                                <div className="notice warning" role="status"><AlertIcon size={16} /><span>{t('setupApplyingSettings')}</span></div>
                            ) : (
                                <div className="notice success" role="status"><ServerIcon size={16} /><span>{t('setupInstallDone')}</span></div>
                            )}
                            <div className="setup-summary">
                                <span>{t('setupHost')}: <b dir="ltr">{formData.host}</b></span>
                                <span>{t('setupApiPort')}: <b dir="ltr">{formData.node_api_port}</b></span>
                                <span>{t('setupVerificationSequence')}: <b>{t('setupApplyStatusRegister')}</b></span>
                            </div>
                            <div className="field">
                                <label className="field-label" htmlFor="setup-node-name">{t('nodeName')}</label>
                                <input className="input" id="setup-node-name" name="name" value={formData.name} onChange={handleChange} maxLength={10} required autoFocus disabled={isLoading} />
                            </div>
                            <div className="form-grid-2">
                                <div className="field">
                                    <label className="field-label" htmlFor="setup-protocol">{t('th_protocol')}</label>
                                    <select className="input" id="setup-protocol" name="protocol" value={formData.protocol} onChange={handleChange} disabled={isLoading}>
                                        <option value="tcp">TCP</option>
                                        <option value="udp">UDP</option>
                                    </select>
                                </div>
                                <div className="field">
                                    <label className="field-label" htmlFor="setup-ovpn-port">{t('ovpnPort')}</label>
                                    <input className="input mono" type="number" id="setup-ovpn-port" name="ovpn_port" value={formData.ovpn_port} onChange={handleChange} min="1" max="65535" required disabled={isLoading} />
                                </div>
                            </div>
                            <div className="field">
                                <label className="field-label" htmlFor="setup-tunnel-address">{t('tunnelAddress')} <span className="field-label-hint">({t('optional')})</span></label>
                                <input className="input mono" id="setup-tunnel-address" name="tunnel_address" value={formData.tunnel_address} onChange={handleChange} dir="ltr" disabled={isLoading} />
                            </div>
                            {error && <div className="notice danger" role="alert"><AlertIcon size={16} /><span>{error}</span></div>}
                        </div>
                        <div className="modal-footer">
                            <button type="button" onClick={goBack} className="btn btn-secondary" disabled={isLoading}>{t('previousStep')}</button>
                            <LoadingButton isLoading={isLoading} type="submit" className="btn btn-primary">{t('applyAndAddNode')}</LoadingButton>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};

export default SetupNodeWizard;
