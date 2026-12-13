import { useState } from 'react';
import { useNavigate } from '../navigation';
import { ScanStepper } from '../components/scan/ScanStepper';
import { ScanConsent } from '../components/scan/ScanConsent';
import { ScanGuidance } from '../components/scan/ScanGuidance';
import { ScanCapture } from '../components/scan/ScanCapture';
import { ScanManualEntry } from '../components/scan/ScanManualEntry';
import { ScanProfileReview } from '../components/scan/ScanProfileReview';
import { useFaceProfile } from '../contexts/FaceProfileContext';
import type { FaceAnalysisResult } from '../utils/faceAnalysis';

type Step = 'consent' | 'guidance' | 'capture' | 'manual' | 'review';

export function Scan() {
  const navigate = useNavigate();
  const { saveProfile } = useFaceProfile();
  const [step, setStep] = useState<Step>('consent');
  const [method, setMethod] = useState<'scan' | 'manual'>('scan');
  const [result, setResult] = useState<FaceAnalysisResult | null>(null);

  const stepIndex = { consent: 0, guidance: 1, capture: 2, manual: 2, review: 3 }[step];

  const handleCaptured = (analysis: FaceAnalysisResult) => {
    setMethod('scan');
    setResult(analysis);
    setStep('review');
  };

  const handleManualComplete = (analysis: FaceAnalysisResult) => {
    setMethod('manual');
    setResult(analysis);
    setStep('review');
  };

  const handleConfirm = (edited: FaceAnalysisResult) => {
    saveProfile({
      faceShape: edited.faceShape,
      faceShapeConfidence: edited.faceShapeConfidence,
      measurements: edited.measurements,
      sizeCategory: edited.sizeCategory,
      monkTone: edited.monkTone,
      undertone: edited.undertone,
      method,
      consentGiven: true,
      createdAt: new Date().toISOString()
    });
    navigate('/recommendations');
  };

  const handleRescan = () => {
    setStep('capture');
  };

  return (
    <div
      className={`mx-auto px-4 py-8 sm:px-6 lg:px-8 transition-all duration-300 ${
        step === 'review' ? 'max-w-5xl' : 'max-w-3xl'
      }`}
    >
      <div className="mb-8 flex justify-center">
        <ScanStepper currentIndex={stepIndex} />
      </div>

      {step === 'consent' && (
        <ScanConsent
          onAgree={() => setStep('guidance')}
          onSkipToManual={() => setStep('manual')}
        />
      )}
      {step === 'guidance' && <ScanGuidance onContinue={() => setStep('capture')} />}
      {step === 'capture' && (
        <ScanCapture
          onCaptured={handleCaptured}
          onFallbackToManual={() => setStep('manual')}
        />
      )}
      {step === 'manual' && <ScanManualEntry onComplete={handleManualComplete} />}
      {step === 'review' && result && (
        <ScanProfileReview
          result={result}
          method={method}
          onConfirm={handleConfirm}
          onRescan={handleRescan}
        />
      )}
    </div>
  );
}
