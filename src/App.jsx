import React, { useState, useEffect, useCallback, useMemo } from 'react';
import confetti from 'canvas-confetti';
import './App.css';

const MODES = { NUMBERS: 'numbers', ALPHABET: 'alphabet' };
const TYPES = { LEARNING: 'learning', QUEST: 'quest' };

const ALL_NUMBERS = Array.from({ length: 100 }, (_, i) => i + 1);
const ALL_ALPHABET = "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ".split("");

const VOWELS = "АЕЁИОУЫЭЮЯ".split("");
const SIGNS = "ЪЬ".split("");

const GAME_LEVELS = [
  { id: 1, name: "Малыш 👶 (2х2)", gridClass: "grid-2x2", size: 4 },
  { id: 2, name: "Новичок 👦 (3х3)", gridClass: "grid-3x3", size: 9 },
  { id: 3, name: "Знаток 🚀 (4х4)", gridClass: "grid-4x4", size: 16 },
  { id: 4, name: "Профи ⭐ (5х5)", gridClass: "grid-5x5", size: 25 },
  { id: 5, name: "Легенда 🏆 (6х6)", gridClass: "grid-6x6", size: 36 }
];

// 🗣️ Глобальная функция озвучки (вынесена из компонента, чтобы не ломать useEffect)
const speakText = (text) => {
  if (!('speechSynthesis' in window)) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();

  const humanVoice = voices.find(v => v.lang.includes('ru') && v.name.includes('Google')) 
                  || voices.find(v => v.lang.includes('ru') && v.name.includes('Natural'))
                  || voices.find(v => v.lang.includes('ru'));

  if (humanVoice) utterance.voice = humanVoice;
  utterance.lang = 'ru-RU';
  
  // Детские настройки голоса
  utterance.rate = 1.0;   
  utterance.pitch = 1.5;  
  utterance.volume = 0.9; 

  window.speechSynthesis.speak(utterance);
};

// Прогрев голосов при старте страницы
if ('speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

export default function App() {
  const [gameMode, setGameMode] = useState(MODES.NUMBERS);
  const [activityType, setActivityType] = useState(TYPES.LEARNING);
  const [levelIdx, setLevelIdx] = useState(0); 
  const [numberPage, setNumberPage] = useState(0);

  const [tiles, setTiles] = useState([]);
  const [draggedIdx, setDraggedIdx] = useState(null);
  const [overIdx, setOverIdx] = useState(null);
  
  const [isOrderCorrect, setIsOrderCorrect] = useState(false); 
  const [currentQuest, setCurrentQuest] = useState(null);       
  const [aiMessage, setAiMessage] = useState("Привет! Давай учиться вместе! 🦉✨");
  const [showWinModal, setShowWinModal] = useState(false);

  const currentLevel = GAME_LEVELS[levelIdx];

  // 1. Вычисляем доступные элементы для текущего экрана
 // 1. Вычисляем доступные элементы для текущего экрана
  const availableItems = useMemo(() => {
    if (gameMode === MODES.NUMBERS) {
      if (activityType === TYPES.LEARNING) {
        const start = numberPage * 10;
        return ALL_NUMBERS.slice(start, start + 10);
      }
      return ALL_NUMBERS.slice(0, currentLevel.size);
    } else {
      // ИСПРАВЛЕНО: В режиме изучения алфавита показываем ВСЕ буквы, а в квесте — по размеру уровня
      if (activityType === TYPES.LEARNING) {
        return ALL_ALPHABET;
      }
      return ALL_ALPHABET.slice(0, currentLevel.size);
    }
  }, [gameMode, activityType, numberPage, currentLevel.size]);

  // 2. Эталонный правильный порядок для проверки победы
  const correctGameOrder = useMemo(() => {
    if (gameMode === MODES.NUMBERS) {
      return Array.from({ length: currentLevel.size }, (_, i) => i + 1);
    }
    return ALL_ALPHABET.slice(0, currentLevel.size);
  }, [gameMode, currentLevel.size]);

  // 3. Функция перемешивания (перенесена выше useEffect, чтобы не было ошибок инициализации)
  const handleGameShuffle = useCallback((shouldSpeak = true) => {
    let shuffled = [...availableItems].sort(() => Math.random() - 0.5);
    
    // Предотвращаем случайное выпадение уже собранного порядка
    while (JSON.stringify(shuffled) === JSON.stringify(correctGameOrder) && correctGameOrder.length > 1) {
      shuffled = [...availableItems].sort(() => Math.random() - 0.5);
    }
    
    setTiles(shuffled);
    setIsOrderCorrect(false);
    setCurrentQuest(null);
    setShowWinModal(false);

    const msg = gameMode === MODES.NUMBERS 
      ? `Перетаскивай цифры мышкой! Расставь их по порядку от 1 до ${currentLevel.size}!`
      : "Буквы перепутались! Перетащи их на свои места по алфавиту!";
    
    setAiMessage(msg);
    if (shouldSpeak) speakText(msg);
  }, [availableItems, correctGameOrder, gameMode, currentLevel.size]);

  // Смена режимов и страниц
  useEffect(() => {
    if (activityType === TYPES.LEARNING) {
      setTiles(availableItems);
      setIsOrderCorrect(false);
      setCurrentQuest(null);
      setAiMessage(gameMode === MODES.NUMBERS ? "Нажимай на числа, и я их назову! 🔢" : "Нажимай на буквы, учим алфавит! 🔤");
    } else {
      handleGameShuffle(false);
    }
  }, [gameMode, activityType, levelIdx, numberPage, availableItems, handleGameShuffle]);

  // ГЕНЕРАЦИЯ ЗАДАНИЯ С ПРИМЕРАМИ
  const handleGiveQuestMessage = () => {
    if (tiles.length === 0) return;
    const randomTile = tiles[Math.floor(Math.random() * tiles.length)];
    let questText = "";
    let questType = "exact"; 

    if (gameMode === MODES.NUMBERS) {
      // Предотвращаем баг, если randomTile не является числом или <= 1
      const numValue = Number(randomTile);
      if (!isNaN(numValue) && numValue > 1) {
        const num2 = Math.floor(Math.random() * (numValue - 1)) + 1;
        const num1 = numValue - num2;
        questText = `Сколько будет ${num1} + ${num2}? Найди и нажми на правильный ответ!`;
      } else {
        questText = `Найди карточку с числом ${randomTile}!`;
      }
    } else {
      const rand = Math.random();
      if (rand < 0.35 && VOWELS.includes(randomTile)) {
        questText = "Найди на экране любую гласную букву!";
        questType = "vowel";
      } else if (rand >= 0.35 && rand < 0.7 && !VOWELS.includes(randomTile) && !SIGNS.includes(randomTile)) {
        questText = "Найди на экране любую согласную букву!";
        questType = "consonant";
      } else {
        questText = `Где же буква ${randomTile}? Нажми на неё!`;
      }
    }

    setCurrentQuest({ text: questText, type: questType, targetValue: randomTile });
    setAiMessage(questText);
    speakText(questText);
  };

  // ДРАГ-ЭНД-ДРОП СБОРКА РЯДА
  const handleDragStart = (idx) => {
    if (isOrderCorrect) return;
    setDraggedIdx(idx);
  };

  const handleDrop = (index) => {
    if (draggedIdx === null || draggedIdx === index || isOrderCorrect) return;

    const newTiles = [...tiles];
    [newTiles[draggedIdx], newTiles[index]] = [newTiles[index], newTiles[draggedIdx]];
    setTiles(newTiles);
    setDraggedIdx(null);
    setOverIdx(null);

    if (JSON.stringify(newTiles) === JSON.stringify(correctGameOrder)) {
      setIsOrderCorrect(true);
      if (confetti) confetti({ particleCount: 40, spread: 40 });
      const orderDoneMsg = "Ура, порядок собран верно! Нажми на кнопку внизу, чтобы получить задание от Совёнка! 🦉";
      setAiMessage(orderDoneMsg);
      speakText(orderDoneMsg);
    }
  };

  // НАЖАТИЕ НА КАРТОЧКУ (Проверка ответа)
  const handleTileClick = (item) => {
    if (activityType === TYPES.LEARNING) {
      let info = `Это число ${item}`;
      if (gameMode === MODES.ALPHABET) {
        if (VOWELS.includes(item)) info = `Буква ${item} — она гласная!`;
        else if (SIGNS.includes(item)) info = `Это ${item} — особый знак!`;
        else info = `Буква ${item} — она согласная!`;
      }
      setAiMessage(info);
      speakText(info);
      return;
    }

    if (activityType === TYPES.QUEST && !currentQuest) {
      if (!isOrderCorrect) {
        speakText("Сначала расставь карточки по порядку, перетаскивая их!");
      } else {
        speakText("Нажми на большую оранжевую кнопку внизу, чтобы получить задание!");
      }
      return;
    }

    if (currentQuest) {
      let isCorrect = false;
      if (currentQuest.type === "exact" && item === currentQuest.targetValue) isCorrect = true;
      if (currentQuest.type === "vowel" && VOWELS.includes(item)) isCorrect = true;
      if (currentQuest.type === "consonant" && !VOWELS.includes(item) && !SIGNS.includes(item)) isCorrect = true;

      if (isCorrect) {
        if (confetti) confetti({ particleCount: 150, spread: 80, origin: { y: 0.5 } });
        setShowWinModal(true);
        speakText("Ура! Ответ верный! Ты супер умничка! Уровень пройден!");
      } else {
        const failMsg = "Ой, это не тот ответ! Попробуй посчитать ещё раз! 🦉";
        setAiMessage(failMsg);
        speakText(failMsg);
        setTimeout(() => setAiMessage(currentQuest.text), 2200);
      }
    }
  };

  const handleNextLevel = () => {
    setShowWinModal(false);
    setIsOrderCorrect(false);
    setCurrentQuest(null);
    setLevelIdx(prev => (prev < GAME_LEVELS.length - 1 ? prev + 1 : 0));
  };

  const getTileColorClass = (item) => {
    if (gameMode === MODES.NUMBERS) return 'wb-tile-number';
    if (VOWELS.includes(item)) return 'wb-tile-vowel';
    if (SIGNS.includes(item)) return 'wb-tile-sign';
    return 'wb-tile-consonant';
  };

  return (
    <div className="fullscreen-app-wrapper">
      <div className="center-app-container">
        
        {/* ШАПКА */}
        <header className="premium-header-card">
          <div className="bento-logo-zone">
            <span className="star-icon">✨</span>
            <h1>Академия Совёнка</h1>
          </div>
          <div className="mode-toggle-bento">
            <button className={`mode-pill-btn ${gameMode === MODES.NUMBERS ? 'selected-num' : ''}`} onClick={() => setGameMode(MODES.NUMBERS)}>
              🔢 Числа
            </button>
            <button className={`mode-pill-btn ${gameMode === MODES.ALPHABET ? 'selected-alph' : ''}`} onClick={() => setGameMode(MODES.ALPHABET)}>
              🔤 Алфавит
            </button>
          </div>
        </header>

        {/* РЕЖИМЫ */}
        <section className="type-selector-bento">
          <button className={`type-btn ${activityType === TYPES.LEARNING ? 'active-learning' : ''}`} onClick={() => setActivityType(TYPES.LEARNING)}>
            📖 Изучение
          </button>
          <button className={`type-btn ${activityType === TYPES.QUEST ? 'active-quest' : ''}`} onClick={() => setActivityType(TYPES.QUEST)}>
            🎮 Квест-Игра
          </button>
        </section>

        {/* ПАНЕЛЬ УРОВНЕЙ */}
        {activityType === TYPES.QUEST && (
          <div className="game-levels-bento-bar">
            {GAME_LEVELS.map((lvl, idx) => (
              <button 
                key={lvl.id} 
                className={`lvl-pill-btn ${idx === levelIdx ? 'active' : ''}`}
                onClick={() => setLevelIdx(idx)}
              >
                {lvl.id}
              </button>
            ))}
          </div>
        )}

        {/* СОВЁНОК */}
        <div className="owl-hero-bento">
          <div className="owl-emoji">🦉</div>
          <div className="speech-bento-bubble">
            <p>{aiMessage}</p>
            {activityType === TYPES.QUEST && <div className="badge-level-name">{currentLevel.name}</div>}
          </div>
        </div>

        {/* СТРАНИЦЫ ДЛЯ ИЗУЧЕНИЯ */}
        {gameMode === MODES.NUMBERS && activityType === TYPES.LEARNING && (
          <div className="pagination-bento-row">
            <button disabled={numberPage === 0} onClick={() => setNumberPage(p => p - 1)}>◀️</button>
            <span>Числа {numberPage * 10 + 1} — {numberPage * 10 + 10}</span>
            <button disabled={numberPage === 9} onClick={() => setNumberPage(p => p + 1)}>▶️</button>
          </div>
        )}

        {/* ИГРОВОЕ ПОЛЕ */}
        <main className={`giant-bento-grid ${activityType === TYPES.LEARNING ? (gameMode === MODES.NUMBERS ? 'num-learning-layout' : 'alph-learning-layout') : currentLevel.gridClass}`}>
          {tiles.map((item, idx) => {
            const isCorrectPosition = activityType === TYPES.QUEST && item === correctGameOrder[idx];
            const colorClass = getTileColorClass(item);

            return (
              <div
                key={`${item}-${idx}`}
                draggable={activityType === TYPES.QUEST && !isOrderCorrect}
                onClick={() => handleTileClick(item)}
                onDragStart={() => handleDragStart(idx)}
                onDragOver={(e) => { e.preventDefault(); setOverIdx(idx); }}
                onDragLeave={() => setOverIdx(null)}
                onDrop={() => handleDrop(idx)}
                className={`wb-style-tile 
                  ${colorClass}
                  ${activityType === TYPES.LEARNING ? 'clickable-edu-mode' : (isOrderCorrect ? 'clickable-edu-mode' : 'draggable-game-mode')} 
                  ${isCorrectPosition && activityType === TYPES.QUEST ? 'tile-correct-place' : ''}
                  ${overIdx === idx ? 'tile-drag-hover' : ''}
                `}
              >
                <span className="wb-tile-content-text">{item}</span>
              </div>
            );
          })}
        </main>

        {/* ДИНАМИЧЕСКИЙ ФУТЕР */}
        {activityType === TYPES.QUEST && (
          <footer className="game-footer-actions">
            {!isOrderCorrect ? (
              <button className="shuffle-action-btn" onClick={() => handleGameShuffle(true)}>
                Перемешать заново 🔀
              </button>
            ) : (
              <button className="shuffle-action-btn quest-active-btn" onClick={handleGiveQuestMessage}>
                Получить задание от Совёнка! 🦉✨
              </button>
            )}
          </footer>
        )}

      </div>

      {/* МОДАЛКА НАГРАДЫ */}
      {showWinModal && (
        <div className="win-modal-overlay">
          <div className="win-modal-card bento-bounce-in">
            <div className="win-modal-owl">🦉🎉🏆</div>
            <h2>Умница! Правильно!</h2>
            <p>{gameMode === MODES.NUMBERS ? "Пример решён абсолютно верно!" : "Буква найдена без ошибок!"}</p>
            <button className="modal-next-level-btn" onClick={handleNextLevel}>
              Идем дальше ➡️
            </button>
          </div>
        </div>
      )}

    </div>
  );
}