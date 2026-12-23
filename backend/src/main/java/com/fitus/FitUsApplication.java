package com.fitus;

import com.fitus.config.FitUsProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(FitUsProperties.class)
public class FitUsApplication {

    public static void main(String[] args) {
        SpringApplication.run(FitUsApplication.class, args);
    }
}
