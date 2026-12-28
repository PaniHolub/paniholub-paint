
"use strict";

// ==========================================
// НАЛАШТУВАННЯ
// ==========================================

const container = document.getElementById("canvas-container");

const colorInput = document.getElementById("color");
const sizeInput = document.getElementById("size");

const layersList = document.getElementById("layers-list");
const opacityInput = document.getElementById("layer-opacity");
const opacityValue = document.getElementById("opacity-value");

const WIDTH = 2000;
const HEIGHT = 1400;
const MAX_HISTORY = 8;

if (!container || !colorInput || !sizeInput ||
    !layersList || !opacityInput || !opacityValue) {
    throw new Error("Не знайдено необхідні елементи HTML редактора!");
}

// ==========================================
// ЗМІННІ
// ==========================================

let color = colorInput.value || "#000000";
let brushSize = Number(sizeInput.value) || 5;

let tool = "brush";
let drawing = false;
let drawingLayer = null;
let drawingPointerId = null;

let layers = [];
let activeLayer = 0;

let history = [];
let opacityHistorySaved = false;

// ==========================================
// СТВОРЕННЯ ШАРУ
// ==========================================

function createLayer(name) {

    const canvas = document.createElement("canvas");

    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    canvas.className = "paint-layer";

    const ctx = canvas.getContext("2d", {
        willReadFrequently: true
    });

    const layer = {
        name,
        canvas,
        ctx,
        opacity: 100,
        visible: true
    };

    container.appendChild(canvas);

    return layer;
}

// ==========================================
// ПОЧАТКОВІ ШАРИ
// ==========================================

for (let i = 1; i <= 4; i++) {
    layers.push(createLayer("Шар " + i));
}

updateLayers();

// ==========================================
// АКТИВНИЙ ШАР
// ==========================================

function getLayer() {
    return layers[activeLayer] || null;
}

// ==========================================
// КООРДИНАТИ МИШІ
// ==========================================

function getPosition(e) {

    const rect = container.getBoundingClientRect();

    const x = Math.floor(
        (e.clientX - rect.left) * WIDTH / rect.width
    );

    const y = Math.floor(
        (e.clientY - rect.top) * HEIGHT / rect.height
    );

    return {
        x: Math.max(0, Math.min(WIDTH - 1, x)),
        y: Math.max(0, Math.min(HEIGHT - 1, y))
    };
}

// ==========================================
// ІСТОРІЯ
// ==========================================

function saveHistory() {

    const snapshot = {
        activeLayer,
        layers: layers.map(layer => ({
            name: layer.name,
            image: layer.ctx.getImageData(
                0, 0, WIDTH, HEIGHT
            ),
            opacity: layer.opacity,
            visible: layer.visible
        }))
    };

    history.push(snapshot);

    if (history.length > MAX_HISTORY) {
        history.shift();
    }
}

// ==========================================
// СКАСУВАННЯ
// ==========================================

function undo() {

    if (history.length === 0) return;

    stopDrawing();

    const previous = history.pop();

    layers.forEach(layer => {
        layer.canvas.remove();
    });

    layers = previous.layers.map(data => {

        const layer = createLayer(data.name);

        layer.ctx.putImageData(data.image, 0, 0);

        layer.opacity = data.opacity;
        layer.visible = data.visible;

        return layer;
    });

    activeLayer = Math.max(
        0,
        Math.min(previous.activeLayer, layers.length - 1)
    );

    updateLayers();
}

document.getElementById("undo").addEventListener("click", undo);

// ==========================================
// ВИБІР ІНСТРУМЕНТА
// ==========================================

function selectTool(selectedTool) {

    stopDrawing();

    tool = selectedTool;

    document.querySelectorAll(".tool").forEach(button => {
        button.classList.remove("active");
    });

    const buttons = {
        brush: "brush-tool",
        eraser: "eraser",
        bucket: "bucket-tool"
    };

    const selectedButton = document.getElementById(
        buttons[selectedTool]
    );

    if (selectedButton) {
        selectedButton.classList.add("active");
    }

    container.style.cursor =
        selectedTool === "bucket" ? "cell" : "crosshair";
}

document.getElementById("brush-tool").addEventListener(
    "click", () => selectTool("brush")
);

document.getElementById("eraser").addEventListener(
    "click", () => selectTool("eraser")
);

document.getElementById("bucket-tool").addEventListener(
    "click", () => selectTool("bucket")
);

// ==========================================
// НАЛАШТУВАННЯ ПЕНЗЛИКА
// ==========================================

colorInput.addEventListener("input", e => {
    color = e.target.value;
});

sizeInput.addEventListener("input", e => {

    brushSize = Number(e.target.value);

    if (!Number.isFinite(brushSize) || brushSize < 1) {
        brushSize = 1;
    }
});

// ==========================================
// ПОЧАТОК МАЛЮВАННЯ
// ==========================================

function startDrawing(e) {

    if (drawing) return;

    if (e.button !== undefined && e.button !== 0) return;

    const layer = getLayer();

    if (!layer || !layer.visible) return;

    const pos = getPosition(e);

    // ЗАЛИВКА

    if (tool === "bucket") {
        bucketFill(pos.x, pos.y);
        return;
    }

    drawing = true;
    drawingLayer = layer;
    drawingPointerId = e.pointerId;

    try {
        container.setPointerCapture(e.pointerId);
    } catch (error) {
        console.warn("Pointer capture:", error);
    }

    saveHistory();

    const ctx = layer.ctx;

    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.lineTo(pos.x, pos.y);

    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (tool === "eraser") {

        ctx.globalCompositeOperation = "destination-out";

    } else {

        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = color;
    }

    ctx.stroke();

    ctx.globalCompositeOperation = "source-over";
}

// ==========================================
// ПРОДОВЖЕННЯ МАЛЮВАННЯ
// ==========================================

function moveDrawing(e) {

    if (!drawing || !drawingLayer) return;

    if (e.pointerId !== drawingPointerId) return;

    const pos = getPosition(e);
    const ctx = drawingLayer.ctx;

    ctx.lineTo(pos.x, pos.y);

    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (tool === "eraser") {

        ctx.globalCompositeOperation = "destination-out";

    } else {

        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = color;
    }

    ctx.stroke();

    ctx.globalCompositeOperation = "source-over";
}

// ==========================================
// ЗАВЕРШЕННЯ МАЛЮВАННЯ
// ==========================================

function stopDrawing(e) {

    if (!drawing) return;

    if (
        e &&
        e.pointerId !== undefined &&
        e.pointerId !== drawingPointerId
    ) {
        return;
    }

    if (drawingLayer) {
        drawingLayer.ctx.closePath();
        drawingLayer.ctx.globalCompositeOperation = "source-over";
    }

    drawing = false;
    drawingLayer = null;
    drawingPointerId = null;
}

// ==========================================
// ПОДІЇ ПОЛОТНА
// ==========================================

container.addEventListener("pointerdown", e => {
    e.preventDefault();
    startDrawing(e);
});

container.addEventListener("pointermove", e => {
    if (drawing) {
        e.preventDefault();
        moveDrawing(e);
    }
});

container.addEventListener("pointerup", stopDrawing);
container.addEventListener("pointercancel", stopDrawing);

container.addEventListener("lostpointercapture", stopDrawing);

// ==========================================
// ЗАЛИВКА
// ==========================================

function bucketFill(x, y) {

    const layer = getLayer();

    if (!layer || !layer.visible) return;

    if (
        x < 0 || x >= WIDTH ||
        y < 0 || y >= HEIGHT
    ) return;

    // ОБ'ЄДНАНЕ ЗОБРАЖЕННЯ

    const merged = document.createElement("canvas");

    merged.width = WIDTH;
    merged.height = HEIGHT;

    const mergedCtx = merged.getContext("2d", {
        willReadFrequently: true
    });

    layers.forEach(item => {

        if (!item.visible) return;

        mergedCtx.globalAlpha = item.opacity / 100;

        mergedCtx.drawImage(item.canvas, 0, 0);
    });

    mergedCtx.globalAlpha = 1;

    const mergedData = mergedCtx.getImageData(
        0, 0, WIDTH, HEIGHT
    );

    const layerData = layer.ctx.getImageData(
        0, 0, WIDTH, HEIGHT
    );

    const pixels = mergedData.data;
    const output = layerData.data;

    const start = (y * WIDTH + x) * 4;

    const targetR = pixels[start];
    const targetG = pixels[start + 1];
    const targetB = pixels[start + 2];
    const targetA = pixels[start + 3];

    // КОЛІР ЗАЛИВКИ

    const colorCanvas = document.createElement("canvas");

    colorCanvas.width = 1;
    colorCanvas.height = 1;

    const colorCtx = colorCanvas.getContext("2d");

    colorCtx.fillStyle = color;
    colorCtx.fillRect(0, 0, 1, 1);

    const fill = colorCtx.getImageData(
        0, 0, 1, 1
    ).data;

    // ПЕРЕВІРКА КОЛЬОРУ

    if (
        targetR === fill[0] &&
        targetG === fill[1] &&
        targetB === fill[2] &&
        targetA === fill[3]
    ) {
        return;
    }

    // ДОПУСК ДЛЯ ЗГЛАДЖЕНИХ КРАЇВ

    const tolerance = 20;

    function matches(index) {

        const i = index * 4;

        return (
            Math.abs(pixels[i] - targetR) <= tolerance &&
            Math.abs(pixels[i + 1] - targetG) <= tolerance &&
            Math.abs(pixels[i + 2] - targetB) <= tolerance &&
            Math.abs(pixels[i + 3] - targetA) <= tolerance
        );
    }

    // ПОШУК СУМІЖНИХ ПІКСЕЛІВ

    const total = WIDTH * HEIGHT;

    const visited = new Uint8Array(total);
    const stack = new Uint32Array(total);

    let stackSize = 0;
    let changed = false;

    const startIndex = y * WIDTH + x;

    stack[stackSize++] = startIndex;
    visited[startIndex] = 1;

    while (stackSize > 0) {

        const index = stack[--stackSize];

        const i = index * 4;

        // ЗАЛИВАЄМО ПІКСЕЛЬ

        output[i] = fill[0];
        output[i + 1] = fill[1];
        output[i + 2] = fill[2];
        output[i + 3] = fill[3];

        changed = true;

        const px = index % WIDTH;
        const py = Math.floor(index / WIDTH);

        // ЛІВОРУЧ

        if (px > 0) {

            const next = index - 1;

            if (!visited[next] && matches(next)) {
                visited[next] = 1;
                stack[stackSize++] = next;
            }
        }

        // ПРАВОРУЧ

        if (px < WIDTH - 1) {

            const next = index + 1;

            if (!visited[next] && matches(next)) {
                visited[next] = 1;
                stack[stackSize++] = next;
            }
        }

        // ВГОРУ

        if (py > 0) {

            const next = index - WIDTH;

            if (!visited[next] && matches(next)) {
                visited[next] = 1;
                stack[stackSize++] = next;
            }
        }

        // ВНИЗ

        if (py < HEIGHT - 1) {

            const next = index + WIDTH;

            if (!visited[next] && matches(next)) {
                visited[next] = 1;
                stack[stackSize++] = next;
            }
        }
    }

    // ЗБЕРІГАЄМО РЕЗУЛЬТАТ

    if (changed) {

        saveHistory();

        layer.ctx.putImageData(layerData, 0, 0);
    }
}

// ==========================================
// ОНОВЛЕННЯ ПАНЕЛІ ШАРІВ
// ==========================================

function updateLayers() {

    layersList.innerHTML = "";

    layers.forEach((layer, index) => {

        layer.canvas.style.display =
            layer.visible ? "block" : "none";

        layer.canvas.style.opacity =
            layer.opacity / 100;

        layer.canvas.style.zIndex = index;

        const item = document.createElement("div");

        item.className = "layer-item";

        if (index === activeLayer) {
            item.classList.add("active");
        }

        // НАЗВА ШАРУ

        const name = document.createElement("span");

        name.textContent = layer.name;

        // КНОПКА ВИДИМОСТІ

        const visibility = document.createElement("button");

        visibility.type = "button";

        visibility.textContent =
            layer.visible ? "👁" : "🚫";

        visibility.title = layer.visible
            ? "Приховати шар"
            : "Показати шар";

        visibility.addEventListener("click", e => {

            e.stopPropagation();

            saveHistory();

            layer.visible = !layer.visible;

            updateLayers();
        });

        item.appendChild(name);
        item.appendChild(visibility);

        // ВИБІР ШАРУ

        item.addEventListener("click", () => {

            activeLayer = index;

            updateLayers();
        });

        layersList.appendChild(item);
    });

    // ПРОЗОРІСТЬ АКТИВНОГО ШАРУ

    const selected = getLayer();

    if (selected) {

        opacityInput.value = selected.opacity;

        opacityValue.textContent =
            selected.opacity + "%";
    }
}

// ==========================================
// ДОДАВАННЯ ШАРУ
// ==========================================

document.getElementById("add-layer").addEventListener(
    "click", () => {

        saveHistory();

        const layer = createLayer(
            "Шар " + (layers.length + 1)
        );

        layers.push(layer);

        activeLayer = layers.length - 1;

        updateLayers();
    }
);

// ==========================================
// ВИДАЛЕННЯ ШАРУ
// ==========================================

document.getElementById("delete-layer").addEventListener(
    "click", () => {

        if (layers.length <= 1) {
            alert("Не можна видалити останній шар!");
            return;
        }

        saveHistory();

        layers[activeLayer].canvas.remove();

        layers.splice(activeLayer, 1);

        activeLayer = Math.max(0, activeLayer - 1);

        updateLayers();
    }
);

// ==========================================
// ПРОЗОРІСТЬ ШАРУ
// ==========================================

opacityInput.addEventListener("pointerdown", () => {

    if (!opacityHistorySaved) {
        saveHistory();
        opacityHistorySaved = true;
    }
});

opacityInput.addEventListener("keydown", () => {

    if (!opacityHistorySaved) {
        saveHistory();
        opacityHistorySaved = true;
    }
});

opacityInput.addEventListener("change", () => {
    opacityHistorySaved = false;
});

opacityInput.addEventListener("pointerup", () => {
    opacityHistorySaved = false;
});

opacityInput.addEventListener("input", e => {

    const layer = getLayer();

    if (!layer) return;

    layer.opacity = Number(e.target.value);

    opacityValue.textContent =
        layer.opacity + "%";

    layer.canvas.style.opacity =
        layer.opacity / 100;
});

// ==========================================
// ОЧИЩЕННЯ ШАРУ
// ==========================================

document.getElementById("clear").addEventListener(
    "click", () => {

        const layer = getLayer();

        if (!layer) return;

        saveHistory();

        layer.ctx.clearRect(
            0, 0, WIDTH, HEIGHT
        );
    }
);

// ==========================================
// ЗБЕРЕЖЕННЯ PNG
// ==========================================

document.getElementById("save").addEventListener(
    "click", () => {

        const output = document.createElement("canvas");

        output.width = WIDTH;
        output.height = HEIGHT;

        const outCtx = output.getContext("2d");

        layers.forEach(layer => {

            if (!layer.visible) return;

            outCtx.globalAlpha = layer.opacity / 100;

            outCtx.drawImage(layer.canvas, 0, 0);
        });

        outCtx.globalAlpha = 1;

        const link = document.createElement("a");

        link.download = "Малюнок.png";

        link.href = output.toDataURL("image/png");

        link.click();
    }
);

// ==========================================
// ЗАВАНТАЖЕННЯ ЗОБРАЖЕННЯ
// ==========================================

document.getElementById("upload").addEventListener(
    "change", e => {

        const file = e.target.files[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {
            alert("Оберіть файл зображення!");
            e.target.value = "";
            return;
        }

        const img = new Image();

        const url = URL.createObjectURL(file);

        img.onload = () => {

            const layer = getLayer();

            if (!layer) {
                URL.revokeObjectURL(url);
                return;
            }

            saveHistory();

            layer.ctx.clearRect(
                0, 0, WIDTH, HEIGHT
            );

            const scale = Math.min(
                WIDTH / img.width,
                HEIGHT / img.height
            );

            const width = img.width * scale;
            const height = img.height * scale;

            layer.ctx.drawImage(
                img,
                (WIDTH - width) / 2,
                (HEIGHT - height) / 2,
                width,
                height
            );

            URL.revokeObjectURL(url);
        };

        img.onerror = () => {

            URL.revokeObjectURL(url);

            alert("Не вдалося відкрити зображення!");
        };

        img.src = url;

        e.target.value = "";
    }
);

// ==========================================
// ПОЧАТКОВИЙ ІНСТРУМЕНТ
// ==========================================

selectTool("brush");

console.log("PANIHOLUB PAINT: редактор запущено!");
