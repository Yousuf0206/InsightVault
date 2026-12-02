// T059: quiz with immediate feedback and an explanation for every answer (FR-010).
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, MIN_TOUCH_TARGET, radius, spacing, useTheme } from '@/components';

export interface QuizQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface Props {
  questions: readonly QuizQuestion[];
  onAnswer?: (questionIndex: number, chosenIndex: number, correct: boolean) => void;
  onComplete: (correctCount: number) => void;
}

export function Quiz({ questions, onAnswer, onComplete }: Props) {
  const { colors } = useTheme();
  const [qi, setQi] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const q = questions[qi];
  if (!q) return null;

  const answered = chosen !== null;
  const isCorrect = chosen === q.correctIndex;
  const last = qi === questions.length - 1;

  const choose = (i: number) => {
    if (answered) return;
    setChosen(i);
    const correct = i === q.correctIndex;
    if (correct) setCorrectCount((c) => c + 1);
    onAnswer?.(qi, i, correct);
  };

  const next = () => {
    if (last) {
      onComplete(correctCount);
      return;
    }
    setQi(qi + 1);
    setChosen(null);
  };

  return (
    <View style={styles.root}>
      <AppText variant="caption" muted>
        Question {qi + 1} of {questions.length}
      </AppText>
      <AppText variant="heading" accessibilityRole="header">
        {q.prompt}
      </AppText>
      <View style={styles.options} accessibilityRole="radiogroup">
        {q.options.map((option, i) => {
          const showCorrect = answered && i === q.correctIndex;
          const showWrong = answered && i === chosen && !isCorrect;
          return (
            <Pressable
              key={i}
              testID={`quiz-option-${i}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen === i, disabled: answered }}
              accessibilityLabel={`${option}${showCorrect ? ', correct answer' : showWrong ? ', your answer, incorrect' : ''}`}
              onPress={() => choose(i)}
              style={[
                styles.option,
                { borderColor: colors.border, backgroundColor: colors.surface },
                showCorrect && { borderColor: colors.success },
                showWrong && { borderColor: colors.danger },
              ]}
            >
              <AppText
                style={showCorrect ? { color: colors.success, fontWeight: '600' } : undefined}
              >
                {showCorrect ? '✓ ' : showWrong ? '✗ ' : ''}
                {option}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {answered && (
        <View style={styles.feedback} accessibilityLiveRegion="polite">
          <AppText variant="label" style={{ color: isCorrect ? colors.success : colors.danger }}>
            {isCorrect ? 'Correct' : 'Not quite'}
          </AppText>
          <AppText>{q.explanation}</AppText>
          <Button label={last ? 'Finish' : 'Next question'} onPress={next} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  options: { gap: spacing.sm },
  option: {
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1.5,
    borderRadius: radius.md,
    padding: spacing.md,
    justifyContent: 'center',
  },
  feedback: { gap: spacing.sm },
});
