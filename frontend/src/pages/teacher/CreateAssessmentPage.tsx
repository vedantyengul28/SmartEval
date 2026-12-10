import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeftIcon, ArrowRightIcon, CircleCheckIcon, WandSparklesIcon } from 'lucide-react';
import { StepBasicInfo } from '../../components/assessments/create/StepBasicInfo';
import { StepModelAnswers } from '../../components/assessments/create/StepModelAnswers';
import { StepQuestions } from '../../components/assessments/create/StepQuestions';
import { StepReview } from '../../components/assessments/create/StepReview';
import { StepRubric } from '../../components/assessments/create/StepRubric';
import { WIZARD_STEPS, useAssessmentDraft } from '../../components/assessments/create/useAssessmentDraft';
import { WizardStepper } from '../../components/assessments/create/WizardStepper';
import { Button, buttonStyles } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAsync } from '../../hooks/useAsync';
import { assessmentApi } from '../../services/assessmentApi';

const stepDescriptions = [
'Name the assessment and set its duration and total marks.',
'Add questions and choose how each will be answered.',
'Write the model answer and the concepts the AI should look for.',
'Split each question’s marks into rubric criteria.',
'Check everything before students can see it.'];


export function CreateAssessmentPage() {
  const wizard = useAssessmentDraft();
  const { data: subjects } = useAsync(() => assessmentApi.subjects());
  const { draft, step, direction, errors } = wizard;
  const isLast = step === WIZARD_STEPS.length - 1;

  if (wizard.created) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
        className="mx-auto mt-10 max-w-lg rounded-2xl border border-line bg-surface p-8 text-center shadow-card">
        
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success">
          <CircleCheckIcon className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-serif text-2xl font-semibold text-ink">{wizard.created.title} is ready</h1>
        <p className="mt-2 text-sm text-ink-muted">
          {wizard.created.questionCount} questions · {wizard.created.totalMarks} marks. It was automatically assigned to every student, so it now appears in their portals — you can remove individual students any time.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link to={`/teacher/assessments/${wizard.created.id}`} className={buttonStyles({ variant: 'primary' })}>
            Manage students
          </Link>
          <Button onClick={wizard.reset}>Create another</Button>
        </div>
      </motion.div>);

  }

  return (
    <>
      <PageHeader
        back={{ to: '/teacher/assessments', label: 'Assessments' }}
        title="Create assessment"
        description="Five short steps. Your model answers and rubrics are what the AI evaluates against."
        actions={
        step === 0 &&
        <Button variant="ghost" onClick={wizard.loadSample} leftIcon={<WandSparklesIcon className="h-4 w-4" />}>
              Fill with sample
            </Button>

        } />
      

      <WizardStepper steps={WIZARD_STEPS} current={step} onSelect={wizard.goTo} />

      <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-card" aria-labelledby="step-title">
        <header className="border-b border-line px-5 py-4 sm:px-6">
          <h2 id="step-title" className="text-[15px] font-semibold text-ink">
            {WIZARD_STEPS[step].label}
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">{stepDescriptions[step]}</p>
        </header>
        <div className="relative px-5 py-6 sm:px-6">
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              initial={{ opacity: 0, x: direction * 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -16 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}>
              
              {step === 0 && <StepBasicInfo draft={draft} errors={errors} subjects={subjects ?? []} onChange={wizard.updateBasics} />}
              {step === 1 &&
              <StepQuestions draft={draft} errors={errors} onUpdate={wizard.updateQuestion} onAdd={wizard.addQuestion} onRemove={wizard.removeQuestion} onMove={wizard.moveQuestion} />
              }
              {step === 2 && <StepModelAnswers draft={draft} errors={errors} onUpdate={wizard.updateQuestion} />}
              {step === 3 && <StepRubric draft={draft} errors={errors} onUpdate={wizard.updateQuestion} />}
              {step === 4 && <StepReview draft={draft} onEdit={wizard.goTo} />}
            </motion.div>
          </AnimatePresence>
        </div>
        <footer className="flex items-center justify-between gap-3 border-t border-line bg-canvas/60 px-5 py-3 sm:px-6">
          <Button variant="ghost" onClick={wizard.back} disabled={step === 0} leftIcon={<ArrowLeftIcon className="h-4 w-4" />}>
            Back
          </Button>
          {isLast ?
          <Button variant="accent" onClick={() => void wizard.submit()} loading={wizard.submitting} leftIcon={<CircleCheckIcon className="h-4 w-4" />}>
              Create Assessment
            </Button> :

          <Button variant="primary" onClick={wizard.next} rightIcon={<ArrowRightIcon className="h-4 w-4" />}>
              Continue
            </Button>
          }
        </footer>
      </section>
    </>);

}