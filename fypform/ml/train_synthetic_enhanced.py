"""
Train ML Model on 500 Synthetic Students
Enhanced with better features and cross-validation
"""

import json
import numpy as np
from sklearn.model_selection import train_test_split, cross_val_score, StratifiedKFold
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    roc_auc_score, precision_score, recall_score, f1_score,
    confusion_matrix, classification_report, precision_recall_curve
)
import joblib
from datetime import datetime


def load_training_data():
    """Load synthetic training data"""
    print("📂 Loading training data...")
    
    with open("ml/synthetic_data/ml_training_data.json", "r") as f:
        data = json.load(f)
    
    print(f"✓ Loaded {data['metadata']['total_samples']} samples")
    print(f"   Positive class (struggled): {data['metadata']['positive_class']}")
    print(f"   Negative class (success): {data['metadata']['negative_class']}")
    print()
    
    return data


def prepare_features(data):
    """Extract features and labels"""
    
    X = []
    y = []
    
    for student in data["students"]:
        features = student["features"]
        
        # Feature vector: [courses_enrolled, pass_rate, gpa, attendance]
        # pass_rate and attendance normalised from 0-100 to 0-1
        X.append([
            features["courses_enrolled_sem1"],
            features["pass_rate_sem1"] / 100.0,
            features["gpa_sem1"],
            features["attendance_sem1"] / 100.0,
        ])
        
        y.append(student["label"])
    
    return np.array(X), np.array(y)


def train_model(X, y):
    """Train and evaluate model"""
    
    print("=" * 60)
    print("Training Logistic Regression Model")
    print("=" * 60)
    print()
    
    # Split data: 60% train, 20% val, 20% test
    X_temp, X_test, y_temp, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=42
    )
    
    X_train, X_val, y_train, y_val = train_test_split(
        X_temp, y_temp, test_size=0.25, stratify=y_temp, random_state=42
    )  # 0.25 of 0.8 = 0.2 of total
    
    print(f"📊 Data Split:")
    print(f"   Training: {len(X_train)} samples")
    print(f"   Validation: {len(X_val)} samples")
    print(f"   Test: {len(X_test)} samples")
    print()
    
    # Train model with class weighting
    print("🔧 Training model...")
    model = LogisticRegression(
        penalty='l2',
        C=1.0,
        class_weight='balanced',
        random_state=42,
        max_iter=1000
    )
    
    model.fit(X_train, y_train)
    print("✓ Model trained")
    print()
    
    # Cross-validation on training set
    print("🔄 Cross-validation (5-fold)...")
    cv_scores = cross_val_score(
        model, X_train, y_train, 
        cv=StratifiedKFold(n_splits=5, shuffle=True, random_state=42),
        scoring='roc_auc'
    )
    
    print(f"   CV ROC-AUC scores: {[f'{s:.3f}' for s in cv_scores]}")
    print(f"   Mean: {cv_scores.mean():.3f} (+/- {cv_scores.std():.3f})")
    print()
    
    # Tune threshold on validation set
    print("🎯 Tuning threshold on validation set...")
    y_val_proba = model.predict_proba(X_val)[:, 1]
    
    precisions, recalls, thresholds = precision_recall_curve(y_val, y_val_proba)
    f1_scores = 2 * (precisions * recalls) / (precisions + recalls + 1e-10)
    
    best_idx = np.argmax(f1_scores)
    best_threshold = thresholds[best_idx] if best_idx < len(thresholds) else 0.5
    
    print(f"   Best threshold: {best_threshold:.3f}")
    print(f"   F1 score at threshold: {f1_scores[best_idx]:.3f}")
    print()
    
    # Evaluate on test set
    print("=" * 60)
    print("Test Set Evaluation")
    print("=" * 60)
    print()
    
    y_test_proba = model.predict_proba(X_test)[:, 1]
    y_test_pred = (y_test_proba > best_threshold).astype(int)
    
    # Metrics
    roc_auc = roc_auc_score(y_test, y_test_proba)
    precision = precision_score(y_test, y_test_pred)
    recall = recall_score(y_test, y_test_pred)
    f1 = f1_score(y_test, y_test_pred)
    
    print(f"📊 Performance Metrics:")
    print(f"   ROC-AUC: {roc_auc:.3f}")
    print(f"   Precision: {precision:.3f} ({precision*100:.1f}%)")
    print(f"   Recall: {recall:.3f} ({recall*100:.1f}%)")
    print(f"   F1 Score: {f1:.3f}")
    print()
    
    # Confusion matrix
    cm = confusion_matrix(y_test, y_test_pred)
    print("📋 Confusion Matrix:")
    print(f"              Predicted")
    print(f"              Success  Struggle")
    print(f"   Success    {cm[0,0]:4d}     {cm[0,1]:4d}")
    print(f"   Struggle   {cm[1,0]:4d}     {cm[1,1]:4d}")
    print()
    
    # Feature importance
    print("🔍 Feature Coefficients:")
    feature_names = ["Courses Enrolled", "Pass Rate", "GPA (Sem 1)", "Attendance (Sem 1)"]
    for name, coef in zip(feature_names, model.coef_[0]):
        direction = "↑ Higher risk" if coef > 0 else "↓ Lower risk"
        print(f"   {name:20s}: {coef:+.4f}  {direction}")
    print(f"   Intercept: {model.intercept_[0]:.4f}")
    print()
    
    # Save model
    print("💾 Saving model...")
    
    model_data = {
        "coefficients": model.coef_[0].tolist(),
        "intercept": float(model.intercept_[0]),
        "threshold": float(best_threshold),
        "feature_names": feature_names,
        "metrics": {
            "roc_auc": float(roc_auc),
            "precision": float(precision),
            "recall": float(recall),
            "f1_score": float(f1),
        },
        "training_info": {
            "n_samples_train": len(X_train),
            "n_samples_test": len(X_test),
            "cv_mean_roc_auc": float(cv_scores.mean()),
            "cv_std_roc_auc": float(cv_scores.std()),
            "trained_at": datetime.now().isoformat(),
            "dataset": "synthetic_500",
            "feature_count": 4,
            "attendance_mean_fill": 0.88,
        }
    }
    
    with open("ml/synthetic_model/model.json", "w") as f:
        json.dump(model_data, f, indent=2)
    
    print("   ✓ model.json (JSON format for Node.js)")
    
    # Also save sklearn model for Python use
    joblib.dump(model, "ml/synthetic_model/model.pkl")
    print("   ✓ model.pkl (sklearn format)")
    print()
    
    print("=" * 60)
    print("✅ Training Complete!")
    print("=" * 60)
    print()
    
    return model, best_threshold, model_data


def compare_with_public_model():
    """Compare with UCI public model"""
    
    print("📊 Model Comparison")
    print("-" * 60)
    
    try:
        with open("ml/public_model/model.json", "r") as f:
            public_model = json.load(f)
        
        print("Public UCI Model:")
        if "metrics" in public_model:
            print(f"   ROC-AUC: {public_model['metrics'].get('roc_auc', 'N/A')}")
            print(f"   Precision: {public_model['metrics'].get('precision', 'N/A')}")
            print(f"   Recall: {public_model['metrics'].get('recall', 'N/A')}")
        else:
            print("   Metrics not available in public model")
        print()
    
    except FileNotFoundError:
        print("Public model not found (optional)")
        print()


def main():
    """Main training pipeline"""
    
    print()
    print("=" * 60)
    print("Enhanced ML Training on 500 Synthetic Students")
    print("=" * 60)
    print()
    
    # Load data
    data = load_training_data()
    
    # Prepare features
    X, y = prepare_features(data)
    
    print(f"📊 Feature Matrix Shape: {X.shape}")
    print(f"   Features: Courses Enrolled, Pass Rate, GPA (Sem 1), Attendance (Sem 1)")
    print()
    
    # Train model
    model, threshold, model_data = train_model(X, y)
    
    # Compare with public model
    compare_with_public_model()
    
    print("🚀 Next Steps:")
    print("   1. Test model: python ml/test_synthetic_model.py")
    print("   2. Update backend to use: ml/synthetic_model/model.json")
    print("   3. Seed database: python ml/seed_database.py")
    print()


if __name__ == "__main__":
    import os
    os.makedirs("ml/synthetic_model", exist_ok=True)
    
    main()
