import Theme, { colorToCss, mixColors } from '../config/Theme.js';
import OrbitRing from '../objects/OrbitRing.js';
import ParticleBurst from '../objects/ParticleBurst.js';
import Planet from '../objects/Planet.js';
import Satellite from '../objects/Satellite.js';
import AudioManager from '../systems/AudioManager.js';
import LevelManager, { LEVELS } from '../systems/LevelManager.js';
import ScoreManager from '../systems/ScoreManager.js';
import TimingSystem from '../systems/TimingSystem.js';

const INITIAL_ORBIT_SPEED = 0.628;
const MAX_ORBIT_SPEED_MULTIPLIER = 10;
const INITIAL_TOLERANCE = 0.45;

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  create() {
    const restarting =
      this.registry.get('orbitSnapRestartTransition') === true;
    this.registry.set('orbitSnapRestartTransition', false);
    this.transitionFadeDuration = restarting
      ? Theme.durations.restartFade
      : Theme.durations.canvasFadeIn;

    this.gameWidth = this.scale.width;
    this.gameHeight = this.scale.height;
    this.backgroundGraphics = null;
    this.orbitRing = null;
    this.centralStar = null;
    this.gameOverOverlay = null;
    this.levelCompleteOverlay = null;
    this.orbitTransitionTween = null;
    this.starApproachTween = null;
    const storedScore = this.registry.get('orbitSnapCampaignScore');
    this.score =
      Number.isSafeInteger(storedScore) && storedScore >= 0 ? storedScore : 0;
    this.streak = 0;
    this.hitsSinceDifficultyIncrease = 0;
    this.gameState = 'playing';
    this.pausedGameState = null;
    this.restartReady = false;
    this.restartStarted = false;
    this.frameCount = 0;
    this.tolerance = INITIAL_TOLERANCE;
    this.isAligned = false;
    this.isNewRecord = false;
    this.highScoreTimer = null;
    this.highScore = ScoreManager.getHighScore();
    const storedPhase = this.registry.get('orbitSnapCurrentPhase');
    const highestUnlockedPhase = LevelManager.getHighestUnlockedPhase();
    this.phaseIndex =
      Number.isInteger(storedPhase) &&
      storedPhase >= 0 &&
      storedPhase <= highestUnlockedPhase
        ? storedPhase
        : highestUnlockedPhase;
    this.registry.set('orbitSnapCurrentPhase', this.phaseIndex);
    this.phase = LevelManager.getPhase(this.phaseIndex);
    this.bodyCount = this.phase.targets.filter(
      (target) => target.kind === 'planet',
    ).length;
    this.targetIndex = 0;
    this.targetHits = 0;

    this.layoutOrbit();
    this.drawBackground();
    this.satellite = new Satellite(
      this,
      this.centerX,
      this.centerY,
      this.orbitRadii[0],
      INITIAL_ORBIT_SPEED,
    );
    this.satellite.setScale(0);
    this.tweens.add({
      targets: this.satellite,
      scaleX: 1,
      scaleY: 1,
      duration: Theme.durations.satelliteEntrance,
      ease: 'Back.easeOut',
    });
    this.planet = this.createPlanet(
      Theme.durations.planetEntranceInitial,
      true,
    );
    this.createHud();
    this.createMuteControl();
    this.layoutHud();

    this.instructionDismissed =
      this.registry.get('orbitSnapInstructionDismissed') === true;
    this.instructionText.setVisible(!this.instructionDismissed);

    this.input.on('pointerdown', this.handleInput, this);
    this.input.keyboard?.on('keydown', this.handleKeyDown, this);
    this.scale.on('resize', this.handleResize, this);
    this.viewportResizeHandler = () => {
      window.clearTimeout(this.resizeTimeout);
      this.resizeTimeout = window.setTimeout(() => {
        this.scale.resize(window.innerWidth, window.innerHeight);
      }, 0);
    };
    this.handleWindowBlur = () => this.pauseGame();
    this.handleWindowFocus = () => this.resumeGame();
    this.handleVisibilityChange = () => {
      if (document.hidden) {
        this.pauseGame();
      } else {
        this.resumeGame();
      }
    };

    window.addEventListener('resize', this.viewportResizeHandler);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('focus', this.handleWindowFocus);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    if (document.hidden) {
      this.pauseGame();
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off('pointerdown', this.handleInput, this);
      this.input.keyboard?.off('keydown', this.handleKeyDown, this);
      this.scale.off('resize', this.handleResize, this);
      window.clearTimeout(this.resizeTimeout);
      window.removeEventListener('resize', this.viewportResizeHandler);
      window.removeEventListener('blur', this.handleWindowBlur);
      window.removeEventListener('focus', this.handleWindowFocus);
      document.removeEventListener(
        'visibilitychange',
        this.handleVisibilityChange,
      );
      this.tweens.killAll();
      this.time.removeAllEvents();
    });

    this.cameras.main.setAlpha(0);
    this.tweens.add({
      targets: this.cameras.main,
      alpha: 1,
      duration: this.transitionFadeDuration,
      ease: 'Sine.easeOut',
    });

    // Integre aqui o evento gameplayStart do SDK da CrazyGames.
  }

  createText(x, y, value, style) {
    return this.add
      .text(x, y, value, {
        fontFamily: Theme.typography.family,
        ...style,
      })
      .setResolution(Theme.typography.resolution);
  }

  createHud() {
    this.scoreText = this.createText(this.centerX, 0, 'Score: 0', {
      fontSize: `${Theme.typography.size.score}px`,
      fontStyle: Theme.typography.weight.bold,
      color: colorToCss(Theme.colors.textPrimary),
    }).setOrigin(0.5, 0);
    this.scoreText.setShadow(
      0,
      2,
      colorToCss(Theme.colors.background),
      3,
      false,
      true,
    );

    this.streakText = this.createText(0, 0, 'x0', {
      fontSize: `${Theme.typography.size.streak}px`,
      fontStyle: Theme.typography.weight.bold,
      color: colorToCss(Theme.colors.accent),
    })
      .setOrigin(0, 0.5)
      .setVisible(false);

    this.highScoreText = this.createText(0, 0, `BEST ${this.highScore}`, {
      fontSize: `${Theme.typography.size.highScore}px`,
      fontStyle: Theme.typography.weight.medium,
      color: colorToCss(Theme.colors.textSecondary),
    });
    this.newHighScoreText = this.createText(0, 0, 'NEW!', {
      fontSize: `${Theme.typography.size.highScore}px`,
      fontStyle: Theme.typography.weight.bold,
      color: colorToCss(Theme.colors.accent),
    }).setVisible(false);

    this.phaseText = this.createText(0, 0, '', {
      fontSize: `${Theme.typography.size.instruction}px`,
      fontStyle: Theme.typography.weight.bold,
      color: colorToCss(Theme.colors.textPrimary),
    }).setOrigin(0.5);
    this.targetText = this.createText(0, 0, '', {
      fontSize: `${Theme.typography.size.status}px`,
      color: colorToCss(Theme.colors.textSecondary),
    }).setOrigin(0.5);

    this.actionText = this.createText(0, 0, 'WAIT FOR ALIGNMENT', {
      fontSize: `${Theme.typography.size.status}px`,
      fontStyle: Theme.typography.weight.bold,
      color: colorToCss(Theme.colors.textSecondary),
    }).setOrigin(0.5);

    this.instructionText = this.createText(
      this.centerX,
      this.instructionY,
      'Tap / Click / Space when aligned',
      {
        fontSize: `${Theme.typography.size.instruction}px`,
        color: colorToCss(Theme.colors.textInstruction),
      },
    )
      .setOrigin(0.5)
      .setAlpha(0.9);
    this.updatePhaseHud();
  }

  createMuteControl() {
    this.muteButton = this.add
      .rectangle(
        0,
        0,
        Theme.layout.muteHitSize,
        Theme.layout.muteHitSize,
        Theme.colors.muteSurface,
        0.9,
      )
      .setStrokeStyle(1, Theme.colors.orbitBase, 0.8)
      .setInteractive({ useHandCursor: true })
      .setDepth(20);

    this.muteIcon = this.add.graphics().setDepth(21);
    this.drawMuteIcon(AudioManager.isMuted());

    this.muteButton.on('pointerdown', () => {
      const muted = AudioManager.toggleMute();
      AudioManager.unlock();
      this.drawMuteIcon(muted);
      // Integre aqui SDK.game.settings.muteAudio quando a CrazyGames for ativada.
    });
  }

  drawMuteIcon(muted) {
    const icon = this.muteIcon;
    icon.clear();
    icon.fillStyle(Theme.colors.textPrimary, 1);
    icon.fillPoints(
      [
        { x: -13, y: -5 },
        { x: -7, y: -5 },
        { x: 1, y: -11 },
        { x: 1, y: 11 },
        { x: -7, y: 5 },
        { x: -13, y: 5 },
      ],
      true,
    );

    icon.lineStyle(2, Theme.colors.textPrimary, 1);
    if (muted) {
      icon.lineBetween(6, -7, 14, 7);
      icon.lineBetween(14, -7, 6, 7);
      return;
    }

    icon.lineBetween(6, -7, 10, -3);
    icon.lineBetween(10, -3, 10, 3);
    icon.lineBetween(10, 3, 6, 7);
    icon.lineBetween(10, -11, 15, -6);
    icon.lineBetween(15, -6, 15, 6);
    icon.lineBetween(15, 6, 10, 11);
  }

  layoutHud() {
    const mobile = this.gameWidth < Theme.layout.desktopBreakpoint;
    const scoreSize = mobile
      ? Theme.typography.size.scoreMobile
      : Theme.typography.size.score;
    const scoreY = mobile
      ? Theme.layout.mobileScoreY
      : Theme.layout.desktopScoreY;
    this.scoreText
      .setFontSize(`${scoreSize}px`)
      .setPosition(this.centerX, scoreY);
    this.streakText.setPosition(
      this.centerX + scoreSize * 2.35,
      scoreY + scoreSize * 0.52,
    );

    this.highScoreText
      .setOrigin(mobile ? 0.5 : 1, 0)
      .setPosition(
        mobile ? this.centerX : this.gameWidth - Theme.layout.desktopHighScoreMargin,
        mobile ? Theme.layout.mobileHighScoreY : Theme.layout.desktopScoreY,
      );
    this.newHighScoreText
      .setOrigin(mobile ? 0 : 1, 0)
      .setPosition(
        mobile
          ? this.centerX + Theme.layout.mobileHighScoreBadgeOffset
          : this.gameWidth -
              Theme.layout.desktopHighScoreMargin -
              Theme.layout.desktopHighScoreBadgeOffset,
        mobile ? Theme.layout.mobileHighScoreY : Theme.layout.desktopScoreY,
      );

    this.actionY = mobile
      ? Theme.layout.actionMobileY
      : Theme.layout.actionDesktopY;
    this.phaseText.setPosition(this.centerX, this.actionY + 30);
    this.targetText.setPosition(this.centerX, this.actionY + 54);
    this.actionText.setPosition(this.centerX, this.actionY);
    this.instructionText.setPosition(this.centerX, this.instructionY);
    const muteX = this.gameWidth - Theme.layout.muteMargin;
    const muteY = this.gameHeight - Theme.layout.muteMargin;
    this.muteButton.setPosition(muteX, muteY);
    this.muteIcon.setPosition(muteX, muteY);
  }

  drawBackground() {
    this.backgroundGraphics ??= this.add.graphics().setDepth(-100);
    this.backgroundGraphics.clear();

    const radius = Math.hypot(this.gameWidth / 2, this.gameHeight / 2);
    const steps = 40;
    for (let index = 0; index < steps; index += 1) {
      const progress = index / (steps - 1);
      this.backgroundGraphics.fillStyle(
        mixColors(
          Theme.colors.background,
          Theme.colors.backgroundCenter,
          progress,
        ),
        1,
      );
      this.backgroundGraphics.fillCircle(
        this.centerX ?? this.gameWidth / 2,
        this.centerY ?? this.gameHeight / 2,
        Math.max(1, radius * (1 - progress)),
      );
    }
  }

  layoutOrbit() {
    this.centerX = this.gameWidth / 2;
    this.centerY = this.gameHeight / 2;
    this.orbitRadius = Math.max(
      Theme.layout.orbitRadiusMinimum,
      Math.min(
        Theme.layout.maxOrbitRadius,
        Math.min(this.gameWidth, this.gameHeight) *
          Theme.layout.orbitRadiusRatio,
        this.gameHeight / 2 - Theme.layout.orbitRadiusBottomMargin,
      ),
    );
    this.instructionY = Math.min(
      this.centerY + this.orbitRadius + Theme.layout.instructionGap,
      this.gameHeight - Theme.layout.instructionBottomMargin,
    );
    this.orbitRadii = LevelManager.getOrbitRadii(
      this.phaseIndex,
      this.orbitRadius,
      this.orbitRadius * Theme.layout.minimumPlanetOrbitRatio,
    );

    this.orbitRing?.destroy();
    this.centralStar?.destroy();
    this.orbitRing = new OrbitRing(
      this,
      this.centerX,
      this.centerY,
      this.orbitRadii,
      this.orbitRadii[this.targetIndex] ?? null,
    );
    this.createCentralStar();
  }

  handleResize(gameSize) {
    const previousState = this.gameState;
    const activeState =
      previousState === 'paused' ? this.pausedGameState : previousState;
    this.gameWidth = gameSize.width;
    this.gameHeight = gameSize.height;
    this.layoutOrbit();
    this.drawBackground();
    if (this.gameState === 'gameover') {
      this.centralStar.setVisible(false);
    }

    if (this.satellite) {
      this.satellite.centerX = this.centerX;
      this.satellite.centerY = this.centerY;
      if (activeState === 'movingOrbit') {
        this.orbitTransitionTween?.stop();
        this.orbitTransitionTween = null;
        this.satellite.radius =
          this.orbitRadii[this.targetIndex] ?? this.orbitRadii.at(-1);
        if (previousState === 'paused') {
          this.pausedGameState = 'playing';
        } else {
          this.gameState = 'playing';
        }
      } else if (activeState === 'approachingStar') {
        this.starApproachTween?.stop();
        this.starApproachTween = null;
        this.satellite.radius = this.orbitRadii.at(-1);
        this.beginStarApproach(previousState === 'paused');
      } else if (this.targetIndex < this.bodyCount) {
        this.satellite.radius = this.orbitRadii[this.targetIndex];
      } else {
        this.satellite.radius = 0;
      }
      this.satellite.syncPosition();
      this.satellite.resetTrail();
    }

    if (this.planet && this.targetIndex < this.bodyCount) {
      const targetAngle = this.planet.getAngle();
      const targetColor = this.planet.color;
      const targetAlpha = this.planet.alpha;
      const targetScale = this.planet.scale;
      this.planet.destroy();
      this.planet = new Planet(
        this,
        this.centerX,
        this.centerY,
        this.orbitRadii[this.targetIndex],
        targetAngle,
        targetColor,
      )
        .setAlpha(targetAlpha)
        .setScale(targetScale);
    }

    this.layoutHud();
    if (this.gameOverOverlay) {
      this.layoutGameOverOverlay();
    }
    if (this.levelCompleteOverlay) {
      this.layoutLevelCompleteOverlay();
    }
  }

  createPlanet(
    entranceDuration = Theme.durations.planetEntrance,
    initialEntrance = false,
  ) {
    const angle = TimingSystem.randomSafeAngle(
      this.satellite.getAngle(),
      Theme.layout.minimumTargetDistance,
    );
    this.currentTarget = this.phase.targets[this.targetIndex];
    const planet = new Planet(
      this,
      this.centerX,
      this.centerY,
      this.orbitRadii[this.targetIndex],
      angle,
      this.currentTarget.color,
    );
    planet
      .setAlpha(0)
      .setScale(
        initialEntrance ? 0 : Theme.motion.planetSpawnScale,
      );
    this.tweens.add({
      targets: planet,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      duration: entranceDuration,
      ease: 'Cubic.easeOut',
    });
    return planet;
  }

  updatePhaseHud() {
    const target = this.phase.targets[this.targetIndex];
    if (!target || !this.phaseText || !this.targetText) {
      return;
    }

    this.phaseText.setText(
      `SYSTEM ${this.phaseIndex + 1}/${LEVELS.length} - ${this.phase.name}`,
    );
    this.targetText.setText(
      target.kind === 'star'
        ? `REACH ${target.name}`
        : `${target.name} - ${this.targetHits}/${target.hitsRequired}`,
    );
  }

  createCentralStar() {
    const geometry = Theme.geometry;
    const star = this.add.graphics();
    star.fillStyle(Theme.colors.accent, 0.12);
    star.fillCircle(this.centerX, this.centerY, geometry.starGlowRadius);

    star.lineStyle(3, Theme.colors.satelliteOutline, 0.9);
    for (let index = 0; index < geometry.starRayCount; index += 1) {
      const angle = (index * Math.PI * 2) / geometry.starRayCount;
      star.lineBetween(
        this.centerX + Math.cos(angle) * geometry.starRayInnerRadius,
        this.centerY + Math.sin(angle) * geometry.starRayInnerRadius,
        this.centerX + Math.cos(angle) * geometry.starRayOuterRadius,
        this.centerY + Math.sin(angle) * geometry.starRayOuterRadius,
      );
    }

    star.fillStyle(Theme.colors.accent, 1);
    star.fillCircle(this.centerX, this.centerY, geometry.starRadius);
    star.fillStyle(Theme.colors.white, 0.95);
    star.fillCircle(
      this.centerX - geometry.starRadius * 0.28,
      this.centerY - geometry.starRadius * 0.28,
      geometry.planetDetailRadius * 1.5,
    );
    this.centralStar = star;
  }

  handleKeyDown(event) {
    if (this.gameState === 'levelcomplete') {
      if (event.code === 'Space') {
        event.preventDefault();
        if (!event.repeat) {
          this.continueToNextPhase();
        }
      } else if (event.code === 'Escape') {
        event.preventDefault();
        if (!event.repeat) {
          this.endLevelSession();
        }
      }
      return;
    }

    if (event.code !== 'Space') {
      return;
    }

    event.preventDefault();
    if (!event.repeat) {
      this.handleInput();
    }
  }

  handleInput(pointer) {
    if (
      pointer &&
      this.muteButton
        ?.getBounds()
        .contains(pointer.worldX, pointer.worldY)
    ) {
      return;
    }

    if (this.gameState === 'paused') {
      return;
    }

    if (this.gameState === 'levelcomplete' || this.gameState === 'finished') {
      return;
    }

    if (this.gameState === 'gameover') {
      if (this.restartReady && !this.restartStarted) {
        this.restartGame();
      }
      return;
    }

    if (this.gameState !== 'playing') {
      return;
    }

    AudioManager.unlock();
    this.dismissInstruction();

    if (
      TimingSystem.isHit(
        this.satellite.getAngle(),
        this.planet.getAngle(),
        this.tolerance,
      )
    ) {
      this.handleHit();
      return;
    }

    this.handleMiss();
  }

  handleHit() {
    const previousPlanet = this.planet;
    previousPlanet.flashHit();
    ParticleBurst.spawn(
      this,
      previousPlanet.x,
      previousPlanet.y,
      previousPlanet.color,
    );
    this.orbitRing.pulse();
    this.time.delayedCall(Theme.durations.hit + 20, () => {
      previousPlanet.destroy();
    });
    AudioManager.playHit();

    this.score += 1;
    this.registry.set('orbitSnapCampaignScore', this.score);
    this.streak += 1;
    this.scoreText.setText(`Score: ${this.score}`);
    this.streakText
      .setText(`x${this.streak}`)
      .setVisible(this.streak >= 2)
      .setAlpha(1);
    const previousTargetIndex = this.targetIndex;
    this.targetHits += 1;
    if (this.targetHits >= this.currentTarget.hitsRequired) {
      this.targetIndex += 1;
      this.targetHits = 0;
    }

    this.tweens.killTweensOf(this.scoreText);
    this.scoreText.setScale(1);
    this.tweens.add({
      targets: this.scoreText,
      scale: 1.2,
      duration: Theme.durations.scorePop / 2,
      yoyo: true,
      ease: 'Back.easeOut',
    });
    this.hitsSinceDifficultyIncrease += 1;
    this.isAligned = false;

    if (this.score > this.highScore) {
      this.highScore = ScoreManager.saveHighScore(this.score);
      this.highScoreText
        .setText(`BEST ${this.highScore}`)
        .setColor(colorToCss(Theme.colors.accent));
      this.showNewHighScore();
    }

    if (this.hitsSinceDifficultyIncrease >= 5) {
      this.hitsSinceDifficultyIncrease = 0;
      this.tolerance = Math.max(0.15, this.tolerance * 0.97);
    }

    if (this.targetIndex >= this.bodyCount) {
      this.beginStarApproach();
    } else {
      this.planet = this.createPlanet();
      this.updatePhaseHud();
      if (this.targetIndex > previousTargetIndex) {
        this.moveToNextOrbit();
      } else {
        this.actionText
          .setText('WAIT FOR ALIGNMENT')
          .setColor(colorToCss(Theme.colors.textSecondary));
      }
    }

    // A sequência permanece visível até um erro; não expira por inatividade.
  }

  getOrbitSpeed(radius) {
    const outerRadius = this.orbitRadii[0];
    const minimumRadius =
      outerRadius / MAX_ORBIT_SPEED_MULTIPLIER ** (2 / 3);
    const scaledRadius = Math.max(radius, minimumRadius);
    const multiplier = Math.min(
      MAX_ORBIT_SPEED_MULTIPLIER,
      (outerRadius / scaledRadius) ** 1.5,
    );
    return INITIAL_ORBIT_SPEED * multiplier;
  }

  moveToNextOrbit() {
    const nextRadius = this.orbitRadii[this.targetIndex];
    this.gameState = 'movingOrbit';
    this.orbitRing.setActiveRadius(nextRadius);
    this.satellite.setSpeed(this.getOrbitSpeed(nextRadius));
    this.actionText
      .setText('MOVING TO NEXT ORBIT')
      .setColor(colorToCss(Theme.colors.textSecondary));
    this.orbitTransitionTween = this.tweens.add({
      targets: this.satellite,
      radius: nextRadius,
      duration: Theme.durations.orbitTransition,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.orbitTransitionTween = null;
        this.satellite.radius = nextRadius;
        this.satellite.resetTrail();
        this.gameState = 'playing';
        this.updateAlignment();
      },
    });
  }

  beginStarApproach(keepPaused = false) {
    this.currentTarget = this.phase.targets[this.bodyCount];
    this.targetIndex = this.bodyCount;
    this.targetHits = 0;
    this.planet = null;
    this.gameState = keepPaused ? 'paused' : 'approachingStar';
    this.pausedGameState = keepPaused ? 'approachingStar' : null;
    this.orbitRing.setActiveRadius(null);
    this.satellite.setSpeed(
      this.getOrbitSpeed(this.orbitRadii.at(-1) * 0.05),
    );
    this.updatePhaseHud();
    this.actionText
      .setText(`APPROACHING ${this.currentTarget.name.toUpperCase()}`)
      .setColor(colorToCss(Theme.colors.accent));
    this.starApproachTween = this.tweens.add({
      targets: this.satellite,
      radius: 0,
      duration: Theme.durations.starApproach,
      ease: 'Sine.easeIn',
      onComplete: () => {
        this.starApproachTween = null;
        this.satellite.radius = 0;
        this.satellite.syncPosition();
        this.completePhase();
      },
    });
    if (keepPaused) {
      this.starApproachTween.pause();
    }
    this.tweens.add({
      targets: this.centralStar,
      scale: 1.4,
      duration: Theme.durations.starApproach,
      yoyo: true,
      ease: 'Sine.easeInOut',
    });
  }

  completePhase() {
    this.gameState = 'levelcomplete';
    LevelManager.unlockNextPhase(this.phaseIndex);
    this.showLevelComplete();
  }

  showNewHighScore() {
    this.isNewRecord = true;
    this.newHighScoreText
      .setVisible(true)
      .setAlpha(1);
    this.tweens.killTweensOf(this.newHighScoreText);
    this.tweens.add({
      targets: this.newHighScoreText,
      alpha: 0,
      delay:
        Theme.durations.highScoreBadge -
        Theme.durations.highScoreBadgeFade,
      duration: Theme.durations.highScoreBadgeFade,
      onComplete: () => this.newHighScoreText.setVisible(false),
    });
    this.highScoreTimer?.remove();
    this.highScoreTimer = this.time.delayedCall(
      Theme.durations.highScoreBadge,
      () => {
        this.highScoreText.setColor(
          colorToCss(Theme.colors.textSecondary),
        );
      },
    );
  }

  handleMiss() {
    this.gameState = 'gameover';
    this.streak = 0;
    this.streakText.setText('x0');
    this.tweens.add({
      targets: this.streakText,
      alpha: 0,
      duration: Theme.durations.instructionFade / 2,
      onComplete: () => this.streakText.setVisible(false),
    });
    this.scoreText.setVisible(false);
    this.highScoreText.setVisible(false);
    this.newHighScoreText.setVisible(false);
    this.actionText.setVisible(false);
    this.phaseText.setVisible(false);
    this.targetText.setVisible(false);
    this.centralStar.setVisible(false);

    this.satellite.shake();
    this.time.delayedCall(Theme.durations.satelliteErrorFlash, () => {
      this.satellite.setVisible(false);
      this.satellite.trail.graphics.setVisible(false);
    });
    ParticleBurst.spawn(
      this,
      this.satellite.x,
      this.satellite.y,
      Theme.colors.danger,
      Theme.motion.errorParticleCount,
      Theme.durations.errorParticles,
    );
    this.tweens.add({
      targets: this.planet,
      alpha: 0,
      scale: 0.85,
      duration: Theme.durations.instructionFade - 100,
      onComplete: () => this.planet.destroy(),
    });
    ScoreManager.saveHighScore(this.score);
    AudioManager.playError();
    this.restartReady = false;
    this.time.delayedCall(Theme.durations.restartCooldown, () => {
      this.restartReady = true;
    });

    // Integre aqui gameplayStop e anúncios rewarded do SDK da CrazyGames.
    this.showGameOver();
  }

  showGameOver() {
    const overlay = this.add
      .rectangle(
        this.centerX,
        this.centerY,
        this.gameWidth,
        this.gameHeight,
        Theme.colors.overlay,
        0,
      )
      .setDepth(10);
    const title = this.createText(0, 0, 'GAME OVER', {
      fontSize: `${Theme.typography.size.gameOverTitle}px`,
      fontStyle: Theme.typography.weight.bold,
      color: colorToCss(Theme.colors.textPrimary),
      align: 'center',
    })
      .setOrigin(0.5)
      .setDepth(11)
      .setScale(Theme.motion.gameOverTitleScale)
      .setAlpha(0);
    const newRecord = this.createText(0, 0, 'NEW HIGH SCORE!', {
      fontSize: `${Theme.typography.size.highScore}px`,
      fontStyle: Theme.typography.weight.bold,
      color: colorToCss(Theme.colors.accent),
      align: 'center',
    })
      .setOrigin(0.5)
      .setDepth(11)
      .setAlpha(0)
      .setVisible(this.isNewRecord);
    const score = this.createText(0, 0, `Score: ${this.score}`, {
      fontSize: `${Theme.typography.size.gameOverScore}px`,
      fontStyle: Theme.typography.weight.bold,
      color: colorToCss(Theme.colors.accent),
      align: 'center',
    })
      .setOrigin(0.5)
      .setDepth(11)
      .setAlpha(0);
    const best = this.createText(0, 0, `Best: ${this.highScore}`, {
      fontSize: `${Theme.typography.size.gameOverBest}px`,
      color: colorToCss(Theme.colors.textSecondary),
      align: 'center',
    })
      .setOrigin(0.5)
      .setDepth(11)
      .setAlpha(0);
    const restart = this.createText(
      0,
      0,
      'Click / Tap / Space to restart',
      {
        fontSize: `${Theme.typography.size.restart}px`,
        color: colorToCss(Theme.colors.textInstruction),
        align: 'center',
      },
    )
      .setOrigin(0.5)
      .setDepth(11)
      .setAlpha(Theme.motion.haloAlpha + 0.4);
    const branding = this.createText(0, 0, 'ORBIT SNAP', {
      fontSize: `${Theme.typography.size.branding}px`,
      color: colorToCss(Theme.colors.orbitBase),
      align: 'center',
    })
      .setOrigin(0.5)
      .setDepth(11)
      .setAlpha(0);

    this.gameOverOverlay = {
      background: overlay,
      title,
      newRecord,
      score,
      best,
      restart,
      branding,
    };
    this.layoutGameOverOverlay();

    this.tweens.add({
      targets: overlay,
      alpha: Theme.motion.overlayAlpha,
      duration: Theme.durations.gameOverEntrance,
      ease: 'Sine.easeOut',
    });
    this.tweens.add({
      targets: title,
      scale: 1,
      alpha: 1,
      duration: Theme.durations.gameOverEntrance,
      ease: 'Back.easeOut',
    });
    this.tweens.add({
      targets: [score, best, newRecord, branding],
      alpha: 1,
      duration: Theme.durations.gameOverEntrance,
    });
    this.tweens.add({
      targets: restart,
      alpha: 1,
      duration: Theme.durations.restartPromptPulse / 2,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  showLevelComplete() {
    const overlay = this.add
      .rectangle(
        this.centerX,
        this.centerY,
        this.gameWidth,
        this.gameHeight,
        Theme.colors.overlay,
        0,
      )
      .setDepth(10);
    const title = this.createText(0, 0, 'SYSTEM COMPLETE', {
      fontSize: `${Theme.typography.size.gameOverTitle}px`,
      fontStyle: Theme.typography.weight.bold,
      color: colorToCss(Theme.colors.textPrimary),
      align: 'center',
    })
      .setOrigin(0.5)
      .setDepth(11)
      .setScale(Theme.motion.gameOverTitleScale)
      .setAlpha(0);
    const detail = this.createText(
      0,
      0,
      `${this.phase.name} - Score: ${this.score}`,
      {
        fontSize: `${Theme.typography.size.highScore}px`,
        fontStyle: Theme.typography.weight.bold,
        color: colorToCss(Theme.colors.accent),
        align: 'center',
      },
    )
      .setOrigin(0.5)
      .setDepth(11)
      .setAlpha(0);
    const nextPhase = LEVELS[this.phaseIndex + 1];
    const status = this.createText(
      0,
      0,
      nextPhase
        ? `Unlocked: ${nextPhase.name}`
        : 'You completed all five systems!',
      {
        fontSize: `${Theme.typography.size.instruction}px`,
        color: colorToCss(Theme.colors.textSecondary),
        align: 'center',
      },
    )
      .setOrigin(0.5)
      .setDepth(11)
      .setAlpha(0);
    const continueButton = nextPhase
      ? this.createText(0, 0, 'CONTINUE', {
          fontSize: `${Theme.typography.size.restart}px`,
          fontStyle: Theme.typography.weight.bold,
          color: colorToCss(Theme.colors.accent),
          align: 'center',
        })
          .setOrigin(0.5)
          .setDepth(11)
          .setInteractive({ useHandCursor: true })
      : null;
    const finishButton = this.createText(
      0,
      0,
      nextPhase ? 'END SESSION' : 'FINISH',
      {
        fontSize: `${Theme.typography.size.restart}px`,
        color: colorToCss(Theme.colors.textPrimary),
        align: 'center',
      },
    )
      .setOrigin(0.5)
      .setDepth(11)
      .setInteractive({ useHandCursor: true });

    continueButton?.on('pointerdown', () => this.continueToNextPhase());
    finishButton.on('pointerdown', () => this.endLevelSession());

    this.levelCompleteOverlay = {
      background: overlay,
      title,
      detail,
      status,
      continueButton,
      finishButton,
    };
    this.layoutLevelCompleteOverlay();

    this.tweens.add({
      targets: overlay,
      alpha: Theme.motion.overlayAlpha,
      duration: Theme.durations.gameOverEntrance,
      ease: 'Sine.easeOut',
    });
    this.tweens.add({
      targets: [title, detail, status],
      alpha: 1,
      duration: Theme.durations.gameOverEntrance,
    });
    const buttons = [continueButton, finishButton].filter(Boolean);
    this.tweens.add({
      targets: buttons,
      alpha: 1,
      duration: Theme.durations.gameOverEntrance,
    });
  }

  layoutLevelCompleteOverlay() {
    if (!this.levelCompleteOverlay) {
      return;
    }

    const { centerX, centerY, gameWidth, gameHeight } = this;
    const mobile = gameWidth < Theme.layout.desktopBreakpoint;
    const titleSize = mobile
      ? Math.min(
          Theme.typography.size.gameOverTitle,
          gameWidth * 0.1,
        )
      : Theme.typography.size.gameOverTitle;
    const overlay = this.levelCompleteOverlay;
    overlay.background
      .setPosition(centerX, centerY)
      .setSize(gameWidth, gameHeight);
    overlay.title
      .setPosition(centerX, centerY - 100)
      .setFontSize(`${titleSize}px`);
    overlay.detail.setPosition(centerX, centerY - 30);
    overlay.status.setPosition(centerX, centerY + 25);
    if (overlay.continueButton) {
      overlay.continueButton.setPosition(centerX - 80, centerY + 100);
    }
    overlay.finishButton.setPosition(
      centerX + (overlay.continueButton ? 80 : 0),
      centerY + 100,
    );
  }

  continueToNextPhase() {
    if (this.restartStarted) {
      return;
    }

    if (this.phaseIndex >= LEVELS.length - 1) {
      this.endLevelSession();
      return;
    }

    this.phaseIndex += 1;
    this.registry.set('orbitSnapCurrentPhase', this.phaseIndex);
    this.restartStarted = true;
    this.tweens.add({
      targets: this.cameras.main,
      alpha: 0,
      duration: Theme.durations.restartFade,
      ease: 'Sine.easeIn',
      onComplete: () => this.scene.restart(),
    });
  }

  endLevelSession() {
    if (this.gameState === 'finished') {
      return;
    }

    this.gameState = 'finished';
    const nextPhase = LEVELS[this.phaseIndex + 1];
    this.levelCompleteOverlay.title.setText('PROGRESS SAVED');
    this.levelCompleteOverlay.status.setText(
      nextPhase
        ? `${nextPhase.name} is unlocked for your next session.`
        : 'You completed all five systems.',
    );
    this.levelCompleteOverlay.continueButton?.setVisible(false);
    this.levelCompleteOverlay.finishButton.setVisible(false);
    this.registry.set(
      'orbitSnapCurrentPhase',
      LevelManager.getHighestUnlockedPhase(),
    );
  }

  layoutGameOverOverlay() {
    if (!this.gameOverOverlay) {
      return;
    }

    const { centerX, centerY, gameWidth, gameHeight } = this;
    const mobile = gameWidth < Theme.layout.desktopBreakpoint;
    const titleSize = mobile
      ? Math.min(
          Theme.typography.size.gameOverTitle,
          gameWidth * 0.135,
        )
      : Theme.typography.size.gameOverTitle;
    const overlay = this.gameOverOverlay;
    overlay.background
      .setPosition(centerX, centerY)
      .setSize(gameWidth, gameHeight);
    overlay.title
      .setPosition(centerX, centerY + Theme.layout.gameOverTitleOffset)
      .setFontSize(`${titleSize}px`);
    overlay.newRecord.setPosition(
      centerX,
      centerY + Theme.layout.gameOverNewRecordOffset,
    );
    overlay.score.setPosition(
      centerX,
      centerY + Theme.layout.gameOverScoreOffset,
    );
    overlay.best.setPosition(
      centerX,
      centerY + Theme.layout.gameOverBestOffset,
    );
    overlay.restart.setPosition(
      centerX,
      centerY + Theme.layout.gameOverRestartOffset,
    );
    overlay.branding.setPosition(
      centerX,
      gameHeight - Theme.layout.gameOverBrandingMargin,
    );
  }

  restartGame() {
    this.restartStarted = true;
    this.registry.set('orbitSnapCampaignScore', 0);
    this.registry.set('orbitSnapRestartTransition', true);
    this.tweens.add({
      targets: this.cameras.main,
      alpha: 0,
      duration: Theme.durations.restartFade,
      ease: 'Sine.easeIn',
      onComplete: () => this.scene.restart(),
    });
  }

  dismissInstruction() {
    if (this.instructionDismissed) {
      return;
    }

    this.instructionDismissed = true;
    this.registry.set('orbitSnapInstructionDismissed', true);
    this.tweens.add({
      targets: this.instructionText,
      alpha: 0,
      duration: Theme.durations.instructionFade,
      onComplete: () => this.instructionText.setVisible(false),
    });
  }

  pauseGame() {
    if (
      this.gameState !== 'playing' &&
      this.gameState !== 'movingOrbit' &&
      this.gameState !== 'approachingStar'
    ) {
      return;
    }

    this.pausedGameState = this.gameState;
    this.gameState = 'paused';
    this.orbitTransitionTween?.pause();
    this.starApproachTween?.pause();
    this.actionText
      .setText('PAUSED')
      .setColor(colorToCss(Theme.colors.textSecondary));
  }

  resumeGame() {
    if (this.gameState !== 'paused' || document.hidden) {
      return;
    }

    this.gameState = this.pausedGameState ?? 'playing';
    this.pausedGameState = null;
    this.orbitTransitionTween?.resume();
    this.starApproachTween?.resume();
    if (this.gameState === 'playing') {
      this.updateAlignment();
    } else if (this.gameState === 'movingOrbit') {
      this.actionText
        .setText('MOVING TO NEXT ORBIT')
        .setColor(colorToCss(Theme.colors.textSecondary));
    } else {
      this.actionText
        .setText(`APPROACHING ${this.currentTarget.name.toUpperCase()}`)
        .setColor(colorToCss(Theme.colors.accent));
    }
  }

  updateAlignment() {
    const aligned = TimingSystem.isHit(
      this.satellite.getAngle(),
      this.planet.getAngle(),
      this.tolerance,
    );
    this.planet.setAligned(aligned);
    this.isAligned = aligned;
    this.actionText
      .setText(aligned ? 'CLICK NOW!' : 'WAIT FOR ALIGNMENT')
      .setColor(
        colorToCss(
          aligned ? Theme.colors.accent : Theme.colors.textSecondary,
        ),
      );
  }

  update(time, delta) {
    this.frameCount += 1;
    if (
      this.gameState !== 'playing' &&
      this.gameState !== 'movingOrbit' &&
      this.gameState !== 'approachingStar'
    ) {
      return;
    }

    this.satellite.update(delta);
    if (this.frameCount % 60 === 0) {
      // DEBUG: remova este log após confirmar speed e angle no console.
      console.log('[DEBUG Orbit Snap]', {
        frame: this.frameCount,
        speed: this.satellite.speed,
        angle: this.satellite.getAngle(),
      });
    }

    if (this.gameState !== 'playing') {
      return;
    }

    const aligned = TimingSystem.isHit(
      this.satellite.getAngle(),
      this.planet.getAngle(),
      this.tolerance,
    );
    this.planet.setAligned(aligned);

    if (aligned !== this.isAligned) {
      this.isAligned = aligned;
      this.actionText
        .setText(aligned ? 'CLICK NOW!' : 'WAIT FOR ALIGNMENT')
        .setColor(
          colorToCss(
            aligned ? Theme.colors.accent : Theme.colors.textSecondary,
          ),
        );
    }
  }
}
