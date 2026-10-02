import React from 'react';
import { CodeIcon, PenLineIcon, TypeIcon } from 'lucide-react';
import type { QuestionType } from '../../types/assessment';
import { questionTypeLabel } from '../../utils/format';
import { Badge } from '../ui/Badge';

export const questionTypeIcons = {
  text: TypeIcon,
  handwritten: PenLineIcon,
  programming: CodeIcon
};

export function QuestionTypeBadge({ type }: {type: QuestionType;}) {
  const Icon = questionTypeIcons[type];
  return (
    <Badge tone="neutral" icon={<Icon className="h-3.5 w-3.5" aria-hidden="true" />}>
      {questionTypeLabel[type]}
    </Badge>);

}