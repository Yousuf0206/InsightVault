// T059: quiz with immediate feedback and an explanation for every answer (FR-010).
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import {
  AppText,
  Button,
  fonts,
  haptics,
  Icon,
  MIN_TOUCH_TARGET,
  PressableScale,
  radius,
  spacing,
  useTheme,
} from '@/components';

const LETTERS = 'ABCDEFGH';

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
    if (correct) haptics.success();
    else haptics.tap();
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
      <View style={styles.progress}>
        <AppText variant="overline" style={{ color: colors.accent }}>
          Question {qi + 1} of {questions.length}
        </AppText>
        <View
          style={styles.bars}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {questions.map((_, i) => (
            <View
              key={i}
              style={[
                styles.bar,
                { backgroundColor: i <= qi ? colors.primary : colors.surfaceMuted },
              ]}
            />
          ))}
        </View>
      </View>
      <AppText variant="title" accessibilityRole="header" style={styles.prompt}>
        {q.prompt}
      </AppText>
      <View style={styles.options} accessibilityRole="radiogroup">
        {q.options.map((option, i) => {
          const showCorrect = answered && i === q.correctIndex;
          const showWrong = answered && i === chosen && !isCorrect;
          const faded = answered && !showCorrect && !showWrong;
          const fg = showCorrect ? colors.success : showWrong ? colors.danger : colors.text;
          return (
            <PressableScale
              key={i}
              testID={`quiz-option-${i}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen === i, disabled: answered }}
              accessibilityLabel={`${option}${showCorrect ? ', correct answer' : showWrong ? ', your answer, incorrect' : ''}`}
              onPress={() => choose(i)}
              disabled={answered}
              scaleTo={0.98}
              style={[
                styles.option,
                { borderColor: colors.hairline, backgroundColor: colors.surface },
                showCorrect && { borderColor: colors.success, backgroundColor: colors.successSoft },
                showWrong && { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
                faded && { opacity: 0.55 },
              ]}
            >
              <View
                style={[
                  styles.letter,
                  {
                    backgroundColor: showCorrect
                      ? colors.success
                      : showWrong
                        ? colors.danger
                        : colors.surfaceMuted,
                  },
                ]}
              >
                {showCorrect || showWrong ? (
                  <Icon
                    name={showCorrect ? 'checkmark' : 'close'}
                    size={16}
                    color={colors.surface}
                  />
                ) : (
                  <AppText variant="label" muted>
                    {LETTERS[i]}
                  </AppText>
                )}
              </View>
              <AppText
                style={[
                  styles.flex,
                  { color: fg },
                  (showCorrect || showWrong) && { fontFamily: fonts.semibold },
                ]}
              >
                {option}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
      {answered && (
        <Animated.View
          entering={FadeInDown.duration(300)}
          style={[
            styles.feedback,
            { backgroundColor: isCorrect ? colors.successSoft : colors.dangerSoft },
          ]}
          accessibilityLiveRegion="polite"
        >
          <View style={styles.feedbackHead}>
            <Icon
              name={isCorrect ? 'checkmark-circle' : 'information-circle'}
              size={22}
              color={isCorrect ? colors.success : colors.danger}
            />
            <AppText
              variant="heading"
              style={{ color: isCorrect ? colors.success : colors.danger }}
            >
              {isCorrect ? 'Correct' : 'Not quite'}
            </AppText>
          </View>
          <AppText>{q.explanation}</AppText>
        </Animated.View>
      )}
      {answered && (
        <Button
          label={last ? 'Finish' : 'Next question'}
          icon={last ? 'flag' : 'arrow-forward'}
          onPress={next}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  progress: { gap: spacing.sm },
  bars: { flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  prompt: { fontSize: 22, lineHeight: 29 },
  options: { gap: spacing.sm + 2 },
  option: {
    minHeight: MIN_TOUCH_TARGET + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1.5,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  letter: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedback: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg },
  feedbackHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
