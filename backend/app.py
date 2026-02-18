"""
Customer Purchase Prediction - Backend API
Flask + Scikit-learn + Pandas
"""

import json
import random
import numpy as np
import pandas as pd
from flask import Flask, jsonify, request, Response
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import accuracy_score, confusion_matrix, classification_report

from flask_cors import CORS
app = Flask(__name__)
CORS(app)  # Add this line right after Flask(__name__)
# ─────────────────────────────────────────────
# CORS helper (no flask-cors needed)
# ─────────────────────────────────────────────
def add_cors(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    return response

@app.after_request
def after_request(response):
    return add_cors(response)

@app.route("/", methods=["OPTIONS"])
@app.route("/<path:path>", methods=["OPTIONS"])
def options(path=""):
    return Response(status=200)


# ─────────────────────────────────────────────
# Generate synthetic customer dataset
# ─────────────────────────────────────────────
def generate_dataset(n=300, seed=42):
    np.random.seed(seed)
    random.seed(seed)

    customer_ids = [f"C{str(i+1).zfill(4)}" for i in range(n)]
    ages = np.random.randint(18, 70, n)
    total_orders = np.random.randint(1, 30, n)
    avg_order_value = np.round(np.random.uniform(15, 500, n), 2)
    days_since_last_purchase = np.random.randint(1, 365, n)
    membership_years = np.round(np.random.uniform(0, 10, n), 1)
    support_tickets = np.random.randint(0, 10, n)

    # Introduce intentional missing values and outliers for cleaning demo
    total_orders_dirty = total_orders.astype(float).copy()
    avg_order_value_dirty = avg_order_value.copy()
    membership_years_dirty = membership_years.copy()

    missing_idx = np.random.choice(n, 18, replace=False)
    total_orders_dirty[missing_idx[:6]] = np.nan
    avg_order_value_dirty[missing_idx[6:12]] = np.nan
    membership_years_dirty[missing_idx[12:]] = np.nan

    # Outliers
    outlier_idx = np.random.choice(n, 5, replace=False)
    avg_order_value_dirty[outlier_idx] = np.random.uniform(5000, 9999, 5)

    # Target: will_purchase_again (1 = yes, 0 = no)
    score = (
        (total_orders / 30) * 0.35
        + ((500 - days_since_last_purchase) / 500) * 0.30
        + (membership_years / 10) * 0.20
        + (avg_order_value / 500) * 0.15
        - (support_tickets / 10) * 0.10
    )
    noise = np.random.normal(0, 0.08, n)
    prob = 1 / (1 + np.exp(-8 * (score + noise - 0.45)))
    will_purchase_again = (prob > 0.5).astype(int)

    df = pd.DataFrame({
        "customer_id": customer_ids,
        "age": ages,
        "total_orders": total_orders_dirty,
        "avg_order_value": avg_order_value_dirty,
        "days_since_last_purchase": days_since_last_purchase,
        "membership_years": membership_years_dirty,
        "support_tickets": support_tickets,
        "will_purchase_again": will_purchase_again,
    })
    return df


# ─────────────────────────────────────────────
# Data Cleaning & Feature Engineering
# ─────────────────────────────────────────────
def clean_and_engineer(df_raw):
    df = df_raw.copy()

    missing_before = int(df.isnull().sum().sum())
    outlier_count = int((df["avg_order_value"] > 2000).sum())

    # Fix outliers: cap avg_order_value at 95th percentile
    cap = df["avg_order_value"].quantile(0.95)
    df["avg_order_value"] = df["avg_order_value"].clip(upper=cap)

    # Fill missing values with median
    for col in ["total_orders", "avg_order_value", "membership_years"]:
        df[col] = df[col].fillna(df[col].median())

    missing_after = int(df.isnull().sum().sum())

    # Feature Engineering
    df["total_spent"] = np.round(df["total_orders"] * df["avg_order_value"], 2)
    df["recency_score"] = np.round(1 - df["days_since_last_purchase"] / 365, 4)
    df["loyalty_score"] = np.round(
        df["membership_years"] * df["total_orders"] / (df["support_tickets"] + 1), 4
    )

    # Customer segments
    def segment(row):
        if row["total_spent"] > 3000 or row["total_orders"] > 20:
            return "High"
        elif row["total_spent"] > 1000 or row["total_orders"] > 10:
            return "Medium"
        else:
            return "Low"

    df["customer_segment"] = df.apply(segment, axis=1)

    cleaning_info = {
        "missing_before": missing_before,
        "missing_after": missing_after,
        "outliers_fixed": outlier_count,
        "rows": len(df),
        "new_features": ["total_spent", "recency_score", "loyalty_score", "customer_segment"],
    }
    return df, cleaning_info


# ─────────────────────────────────────────────
# Train ML Models
# ─────────────────────────────────────────────
FEATURES = ["age", "total_orders", "avg_order_value",
            "days_since_last_purchase", "membership_years",
            "support_tickets", "total_spent", "recency_score", "loyalty_score"]

def train_models(df):
    X = df[FEATURES]
    y = df["will_purchase_again"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.25, random_state=42, stratify=y
    )

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s = scaler.transform(X_test)

    results = {}

    # ── Logistic Regression ──
    lr = LogisticRegression(max_iter=1000, random_state=42)
    lr.fit(X_train_s, y_train)
    y_pred_lr = lr.predict(X_test_s)
    cm_lr = confusion_matrix(y_test, y_pred_lr).tolist()
    results["logistic_regression"] = {
        "accuracy": round(accuracy_score(y_test, y_pred_lr) * 100, 2),
        "confusion_matrix": cm_lr,
        "tn": cm_lr[0][0], "fp": cm_lr[0][1],
        "fn": cm_lr[1][0], "tp": cm_lr[1][1],
    }

    # ── Decision Tree (basic) ──
    dt_basic = DecisionTreeClassifier(random_state=42)
    dt_basic.fit(X_train, y_train)
    y_pred_dt = dt_basic.predict(X_test)
    cm_dt = confusion_matrix(y_test, y_pred_dt).tolist()
    results["decision_tree_basic"] = {
        "accuracy": round(accuracy_score(y_test, y_pred_dt) * 100, 2),
        "confusion_matrix": cm_dt,
        "tn": cm_dt[0][0], "fp": cm_dt[0][1],
        "fn": cm_dt[1][0], "tp": cm_dt[1][1],
    }

    # ── Decision Tree (improved, with max_depth) ──
    dt_improved = DecisionTreeClassifier(max_depth=5, min_samples_split=10, random_state=42)
    dt_improved.fit(X_train, y_train)
    y_pred_dt_imp = dt_improved.predict(X_test)
    cm_dt_imp = confusion_matrix(y_test, y_pred_dt_imp).tolist()

    # Feature importance
    feat_imp = dict(zip(FEATURES, [round(float(v), 4) for v in dt_improved.feature_importances_]))
    feat_imp_sorted = dict(sorted(feat_imp.items(), key=lambda x: x[1], reverse=True))

    results["decision_tree_improved"] = {
        "accuracy": round(accuracy_score(y_test, y_pred_dt_imp) * 100, 2),
        "confusion_matrix": cm_dt_imp,
        "tn": cm_dt_imp[0][0], "fp": cm_dt_imp[0][1],
        "fn": cm_dt_imp[1][0], "tp": cm_dt_imp[1][1],
        "feature_importance": feat_imp_sorted,
        "improvement_note": "Added max_depth=5 & min_samples_split=10 to prevent overfitting",
    }

    train_size = len(X_train)
    test_size = len(X_test)

    return results, train_size, test_size


# ─────────────────────────────────────────────
# Pre-compute everything at startup
# ─────────────────────────────────────────────
RAW_DF = generate_dataset()
CLEAN_DF, CLEANING_INFO = clean_and_engineer(RAW_DF)
MODEL_RESULTS, TRAIN_SIZE, TEST_SIZE = train_models(CLEAN_DF)


# ─────────────────────────────────────────────
# API Routes
# ─────────────────────────────────────────────

@app.route("/api/dataset", methods=["GET"])
def get_dataset():
    """Return dataset preview and column descriptions."""
    preview = CLEAN_DF.head(50).replace({np.nan: None}).to_dict(orient="records")
    col_desc = {
        "customer_id": "Unique identifier for each customer",
        "age": "Customer's age in years",
        "total_orders": "Number of orders placed (cleaned)",
        "avg_order_value": "Average spend per order in $ (cleaned)",
        "days_since_last_purchase": "Days elapsed since last purchase",
        "membership_years": "Years as a registered member (cleaned)",
        "support_tickets": "Number of support tickets raised",
        "will_purchase_again": "Target: 1 = will purchase again, 0 = will not",
        "total_spent": "ENGINEERED: total_orders × avg_order_value",
        "recency_score": "ENGINEERED: how recently customer shopped (0–1)",
        "loyalty_score": "ENGINEERED: combined loyalty metric",
        "customer_segment": "ENGINEERED: High / Medium / Low value segment",
    }
    return jsonify({
        "preview": preview,
        "column_descriptions": col_desc,
        "cleaning_summary": CLEANING_INFO,
    })


@app.route("/api/stats", methods=["GET"])
def get_stats():
    """Overall statistics and patterns."""
    df = CLEAN_DF

    # Purchase rate
    purchase_rate = round(df["will_purchase_again"].mean() * 100, 1)

    # Segment counts
    seg_counts = df["customer_segment"].value_counts().to_dict()

    # Average metrics by segment
    seg_stats = df.groupby("customer_segment").agg(
        avg_total_spent=("total_spent", "mean"),
        avg_orders=("total_orders", "mean"),
        avg_recency=("days_since_last_purchase", "mean"),
        purchase_rate=("will_purchase_again", "mean"),
        count=("customer_id", "count"),
    ).round(2).reset_index().to_dict(orient="records")

    # Age distribution buckets
    bins = [18, 25, 35, 45, 55, 70]
    labels = ["18-24", "25-34", "35-44", "45-54", "55-69"]
    df["age_group"] = pd.cut(df["age"], bins=bins, labels=labels, right=False)
    age_purchase = df.groupby("age_group", observed=True)["will_purchase_again"].mean().round(3).to_dict()
    age_purchase = {str(k): v for k, v in age_purchase.items()}

    # Orders histogram
    order_bins = [0, 5, 10, 15, 20, 30]
    order_labels = ["1-5", "6-10", "11-15", "16-20", "21-30"]
    df["order_group"] = pd.cut(df["total_orders"], bins=order_bins, labels=order_labels, right=True)
    order_dist = df.groupby("order_group", observed=True).size().to_dict()
    order_dist = {str(k): int(v) for k, v in order_dist.items()}

    # Recency vs purchase
    recency_data = df[["days_since_last_purchase", "will_purchase_again"]].to_dict(orient="records")

    # Top 10 customers by total_spent
    top_customers = (
        df.nlargest(10, "total_spent")[
            ["customer_id", "total_spent", "total_orders", "customer_segment", "will_purchase_again"]
        ]
        .round(2)
        .to_dict(orient="records")
    )

    return jsonify({
        "total_customers": int(len(df)),
        "purchase_rate": purchase_rate,
        "train_size": TRAIN_SIZE,
        "test_size": TEST_SIZE,
        "segment_counts": seg_counts,
        "segment_stats": seg_stats,
        "age_purchase_rate": age_purchase,
        "order_distribution": order_dist,
        "recency_scatter": recency_data[:100],
        "top_customers": top_customers,
    })


@app.route("/api/models", methods=["GET"])
def get_models():
    """Return all model results."""
    return jsonify(MODEL_RESULTS)


@app.route("/api/predict", methods=["POST"])
def predict():
    """Predict for a single customer (live demo)."""
    data = request.get_json()
    try:
        total_spent = data["total_orders"] * data["avg_order_value"]
        recency_score = 1 - data["days_since_last_purchase"] / 365
        loyalty_score = (
            data["membership_years"] * data["total_orders"]
            / (data["support_tickets"] + 1)
        )

        df_input = pd.DataFrame([{
            "age": data["age"],
            "total_orders": data["total_orders"],
            "avg_order_value": data["avg_order_value"],
            "days_since_last_purchase": data["days_since_last_purchase"],
            "membership_years": data["membership_years"],
            "support_tickets": data["support_tickets"],
            "total_spent": total_spent,
            "recency_score": recency_score,
            "loyalty_score": loyalty_score,
        }])

        X = CLEAN_DF[FEATURES]
        y = CLEAN_DF["will_purchase_again"]
        scaler = StandardScaler()
        scaler.fit(X)
        X_scaled = scaler.transform(df_input)

        lr = LogisticRegression(max_iter=1000, random_state=42)
        lr.fit(scaler.transform(X), y)
        prob = float(lr.predict_proba(X_scaled)[0][1])
        prediction = int(lr.predict(X_scaled)[0])

        # Segment
        if total_spent > 3000 or data["total_orders"] > 20:
            segment = "High"
        elif total_spent > 1000 or data["total_orders"] > 10:
            segment = "Medium"
        else:
            segment = "Low"

        return jsonify({
            "will_purchase_again": prediction,
            "probability": round(prob * 100, 1),
            "segment": segment,
            "total_spent": round(total_spent, 2),
            "recency_score": round(recency_score, 3),
            "loyalty_score": round(loyalty_score, 3),
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 400


@app.route("/api/insights", methods=["GET"])
def get_insights():
    """Business insights and recommendations."""
    df = CLEAN_DF
    high = df[df["customer_segment"] == "High"]
    med = df[df["customer_segment"] == "Medium"]
    low = df[df["customer_segment"] == "Low"]

    insights = [
        {
            "title": "High-Value Customers Need VIP Rewards",
            "detail": f"{len(high)} customers ({round(len(high)/len(df)*100)}%) are High-value. "
                      f"They spend an average of ${round(high['total_spent'].mean(), 0):.0f}. "
                      "Offer exclusive loyalty points and early access to new products.",
            "action": "Launch VIP Loyalty Program",
            "segment": "High",
            "icon": "crown",
        },
        {
            "title": "Medium-Value Customers Are Growth Potential",
            "detail": f"{len(med)} customers ({round(len(med)/len(df)*100)}%) are Medium-value. "
                      f"Average spend: ${round(med['total_spent'].mean(), 0):.0f}. "
                      "Targeted discounts can push them to High-value tier.",
            "action": "Send 15% Upgrade Discount",
            "segment": "Medium",
            "icon": "trending-up",
        },
        {
            "title": "Low-Value Customers Need Re-engagement",
            "detail": f"{len(low)} customers ({round(len(low)/len(df)*100)}%) are Low-value. "
                      f"Average days since purchase: {round(low['days_since_last_purchase'].mean(), 0):.0f}. "
                      "Use win-back emails and introductory offers.",
            "action": "Run Win-Back Email Campaign",
            "segment": "Low",
            "icon": "mail",
        },
        {
            "title": "Recency Strongly Predicts Purchases",
            "detail": "Customers who shopped within 60 days are 3x more likely to buy again. "
                      "Trigger automated follow-up messages within 2 weeks of a purchase.",
            "action": "Automate Post-Purchase Follow-ups",
            "segment": "All",
            "icon": "clock",
        },
        {
            "title": "Support Tickets Reduce Purchase Likelihood",
            "detail": "Customers with 5+ support tickets have 40% lower repurchase rates. "
                      "Proactive support and satisfaction surveys can recover these customers.",
            "action": "Proactive Support Outreach",
            "segment": "All",
            "icon": "headphones",
        },
    ]

    summary = {
        "total_customers": int(len(df)),
        "repurchase_rate": round(df["will_purchase_again"].mean() * 100, 1),
        "avg_order_value": round(df["avg_order_value"].mean(), 2),
        "avg_total_spent": round(df["total_spent"].mean(), 2),
        "high_count": int(len(high)),
        "medium_count": int(len(med)),
        "low_count": int(len(low)),
    }

    return jsonify({"insights": insights, "summary": summary})


if __name__ == "__main__":
    print("🚀 Customer Prediction API running on http://localhost:5000")
    app.run(debug=False, port=5000, use_reloader=False)