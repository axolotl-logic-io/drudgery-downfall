#!/usr/bin/env bash

DICT_PATH=/usr/share/dict/words

function random_word() {
    word_idx=$((RANDOM % $(wc -l $DICT_PATH | awk '{print $1}')))

    head -n $word_idx $DICT_PATH | tail -1
}

function random_id() {
	echo "$(random_word)-$(random_word)-$(random_word)-$(random_word)"
}

random_id

